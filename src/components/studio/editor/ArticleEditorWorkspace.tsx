"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Save,
  Send,
} from "lucide-react";
import { saveArticleDraftAction } from "@/app/studio/articles/actions";
import {
  Badge,
  type EditorialArticleType,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import {
  calculateReadingTimeMinutes,
  extractPlainTextFromTipTap,
} from "@/lib/editorial/helpers";
import type {
  ArticleSeoMeta,
  ArticleSourceInput,
  ArticleTypeData,
  EditableArticlePayload,
  MediaAssetRow,
  TaxonomyAngle,
  TaxonomyAxis,
} from "@/lib/editorial/types";
import {
  ArticleInspectorDrawer,
  type InspectorTabKey,
} from "./ArticleInspectorDrawer";
import { TipTapCanvas } from "./TipTapCanvas";

interface DraftSnapshot {
  type: EditorialArticleType;
  title: string;
  subtitle: string;
  excerpt: string;
  slug: string;
  content_json: Record<string, unknown>;
  coverMedia: MediaAssetRow | null;
  type_data: ArticleTypeData;
  seo_meta: ArticleSeoMeta;
  axisIds: string[];
  angleIds: string[];
  tags: string[];
  sources: ArticleSourceInput[];
}

interface StoredLocalBackup {
  savedAt: number;
  baseVersion: number;
  draft: DraftSnapshot;
}

type SaveStatusState =
  | "idle"
  | "dirty"
  | "saving"
  | "saved"
  | "offline_backup"
  | "conflict"
  | "error";

export interface ArticleEditorWorkspaceProps {
  mode: "create" | "edit";
  initialArticle: EditableArticlePayload;
  editable: boolean;
  axes: TaxonomyAxis[];
  angles: TaxonomyAngle[];
  authorName: string;
  siteHostLabel: string;
}

function getBackupStorageKey(articleId: string | null): string {
  return `rawabet:draft:${articleId || "new"}`;
}

export function ArticleEditorWorkspace({
  mode,
  initialArticle,
  editable,
  axes,
  angles,
  authorName,
  siteHostLabel,
}: ArticleEditorWorkspaceProps) {
  const router = useRouter();
  const { pushToast } = useToast();

  const [articleId, setArticleId] = useState<string | null>(
    mode === "edit" ? initialArticle.id : null
  );
  const [version, setVersion] = useState<number>(initialArticle.version);
  const [saveStatus, setSaveStatus] = useState<SaveStatusState>(
    mode === "edit" ? "saved" : "idle"
  );
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [conflictState, setConflictState] = useState<{
    message: string;
    currentVersion?: number;
  } | null>(null);
  const [pendingRecovery, setPendingRecovery] =
    useState<StoredLocalBackup | null>(null);
  const [editorResetKey, setEditorResetKey] = useState(0);

  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTabKey>("editorial");

  // Draft fields state
  const [draft, setDraft] = useState<DraftSnapshot>({
    type: initialArticle.type,
    title: initialArticle.title,
    subtitle: initialArticle.subtitle,
    excerpt: initialArticle.excerpt,
    slug: initialArticle.slug,
    content_json: initialArticle.content_json,
    coverMedia: initialArticle.coverMedia,
    type_data: initialArticle.type_data,
    seo_meta: initialArticle.seo_meta,
    axisIds: initialArticle.axisIds,
    angleIds: initialArticle.angleIds,
    tags: initialArticle.tags,
    sources: initialArticle.sources,
  });

  const [readingTimeMin, setReadingTimeMin] = useState<number>(
    initialArticle.reading_time_min
  );

  // Refs to guarantee single sequential save queue and fresh snapshot access
  const latestDraftRef = useRef(draft);
  const latestArticleIdRef = useRef(articleId);
  const latestVersionRef = useRef(version);
  const isSavingRef = useRef(false);
  const pendingQueuedSaveRef = useRef(false);
  const autosaveTimerRef = useRef<number | null>(null);
  const conflictRef = useRef(conflictState);

  useEffect(() => {
    latestDraftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    latestArticleIdRef.current = articleId;
  }, [articleId]);

  useEffect(() => {
    latestVersionRef.current = version;
  }, [version]);

  useEffect(() => {
    conflictRef.current = conflictState;
  }, [conflictState]);

  // Check localStorage backup after hydration via micro-timer so effect stays lint-clean
  useEffect(() => {
    if (!editable || typeof window === "undefined") return;
    const key = getBackupStorageKey(mode === "edit" ? initialArticle.id : null);
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return;
        const parsed = JSON.parse(raw) as StoredLocalBackup;
        if (!parsed || typeof parsed !== "object" || !parsed.draft) return;

        const serverTime = initialArticle.updated_at
          ? Date.parse(initialArticle.updated_at)
          : 0;
        const isNewer =
          mode === "create" ||
          (Number.isFinite(parsed.savedAt) && parsed.savedAt > serverTime);

        if (isNewer && parsed.draft.title?.trim()) {
          setPendingRecovery(parsed);
        } else {
          window.localStorage.removeItem(key);
        }
      } catch {
        window.localStorage.removeItem(key);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [editable, initialArticle.id, initialArticle.updated_at, mode]);

  const writeLocalBackup = useCallback(
    (snapshot: DraftSnapshot, currentId: string | null, currentVer: number) => {
      if (!editable || typeof window === "undefined") return;
      try {
        const key = getBackupStorageKey(currentId);
        const payload: StoredLocalBackup = {
          savedAt: Date.now(),
          baseVersion: currentVer,
          draft: snapshot,
        };
        window.localStorage.setItem(key, JSON.stringify(payload));
      } catch {
        // Ignore quota exceeded
      }
    },
    [editable]
  );

  const clearLocalBackup = useCallback((currentId: string | null) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(getBackupStorageKey(currentId));
      window.localStorage.removeItem(getBackupStorageKey(null));
    } catch {
      // Ignore
    }
  }, []);

  const executeSaveRef = useRef<((trigger: "auto" | "manual") => Promise<void>) | null>(
    null
  );

  async function runSave(trigger: "auto" | "manual") {
    if (!editable) return;
    if (conflictRef.current) return;

    const currentDraft = latestDraftRef.current;
    if (!currentDraft.title.trim()) {
      if (trigger === "manual") {
        setSaveStatus("error");
        setSaveMessage("عنوان المادة مطلوب قبل الحفظ.");
      }
      return;
    }

    if (isSavingRef.current) {
      pendingQueuedSaveRef.current = true;
      return;
    }

    isSavingRef.current = true;
    setSaveStatus("saving");
    setSaveMessage(null);

    const targetId = latestArticleIdRef.current;
    const targetVersion = latestVersionRef.current;

    try {
      const res = await saveArticleDraftAction({
        id: targetId ?? undefined,
        expectedVersion: targetId ? targetVersion : undefined,
        type: currentDraft.type,
        title: currentDraft.title,
        subtitle: currentDraft.subtitle,
        excerpt: currentDraft.excerpt,
        slug: currentDraft.slug,
        content_json: JSON.parse(
          JSON.stringify(currentDraft.content_json)
        ) as Record<string, unknown>,
        cover_media_id: currentDraft.coverMedia?.id ?? null,
        type_data: currentDraft.type_data as Record<string, unknown>,
        seo_meta: currentDraft.seo_meta,
        axisIds: currentDraft.axisIds,
        angleIds: currentDraft.angleIds,
        tags: currentDraft.tags,
        sources: currentDraft.sources,
      });

      if (!res.ok) {
        if (res.code === "CONFLICT") {
          setConflictState({
            message:
              res.error ??
              "تم تحديث هذه المسودة من قِبل محرر آخر أثناء تعديلك.",
            currentVersion: res.currentVersion,
          });
          setSaveStatus("conflict");
          setSaveMessage(res.error ?? null);
          pendingQueuedSaveRef.current = false;
          return;
        }

        if (
          res.code === "SLUG_CONFLICT" ||
          res.code === "VALIDATION" ||
          res.code === "FORBIDDEN"
        ) {
          setSaveStatus("error");
          setSaveMessage(res.error ?? "تعذّر حفظ المسودة.");
          if (trigger === "manual" && res.error) {
            pushToast({ message: res.error, tone: "danger" });
          }
          return;
        }

        writeLocalBackup(currentDraft, targetId, targetVersion);
        setSaveStatus("offline_backup");
        setSaveMessage(
          res.error ?? "تعذّر الحفظ على الخادم؛ التغييرات محفوظة محلياً."
        );
        return;
      }

      const nextId = res.articleId ?? targetId;
      const nextVersion = res.version ?? targetVersion;

      clearLocalBackup(targetId);
      if (nextId) {
        clearLocalBackup(nextId);
      }

      if (!targetId && nextId && typeof window !== "undefined") {
        window.history.replaceState(null, "", `/studio/articles/${nextId}`);
      }

      latestArticleIdRef.current = nextId ?? null;
      latestVersionRef.current = nextVersion;
      setArticleId(nextId ?? null);
      setVersion(nextVersion);

      const currentLatest = latestDraftRef.current;
      const syncedDraft: DraftSnapshot = {
        ...currentLatest,
        slug: currentLatest.slug || res.slug || currentLatest.slug,
        sources: res.savedSources ?? currentLatest.sources,
      };
      latestDraftRef.current = syncedDraft;
      setDraft(syncedDraft);

      if (typeof res.readingTimeMin === "number") {
        setReadingTimeMin(res.readingTimeMin);
      }

      setSaveStatus("saved");
      setSaveMessage(null);
      if (trigger === "manual") {
        pushToast({ message: "تم حفظ المسودة.", tone: "calm" });
      }
    } catch {
      writeLocalBackup(
        latestDraftRef.current,
        latestArticleIdRef.current,
        latestVersionRef.current
      );
      setSaveStatus("offline_backup");
      setSaveMessage("تعذّر الاتصال؛ النسخة محفوظة محلياً وستُرفع تلقائياً.");
    } finally {
      isSavingRef.current = false;
      if (pendingQueuedSaveRef.current && !conflictRef.current) {
        pendingQueuedSaveRef.current = false;
        window.setTimeout(() => {
          void executeSaveRef.current?.("auto");
        }, 300);
      }
    }
  }

  useEffect(() => {
    executeSaveRef.current = runSave;
  });

  // Automatic retry when network comes back online
  useEffect(() => {
    if (!editable || typeof window === "undefined") return;
    function handleOnline() {
      if (
        saveStatus === "offline_backup" ||
        saveStatus === "dirty" ||
        saveStatus === "error"
      ) {
        void executeSaveRef.current?.("auto");
      }
    }
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [editable, saveStatus]);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
    };
  }, []);

  const updateDraft = useCallback(
    (updater: (prev: DraftSnapshot) => DraftSnapshot) => {
      const next = updater(latestDraftRef.current);
      latestDraftRef.current = next;
      setDraft(next);

      const plain = extractPlainTextFromTipTap(next.content_json);
      setReadingTimeMin(calculateReadingTimeMinutes(plain));

      if (editable && !conflictRef.current) {
        writeLocalBackup(
          next,
          latestArticleIdRef.current,
          latestVersionRef.current
        );
        setSaveStatus("dirty");
        setSaveMessage(null);

        if (autosaveTimerRef.current) {
          window.clearTimeout(autosaveTimerRef.current);
        }
        if (next.title.trim().length > 0) {
          autosaveTimerRef.current = window.setTimeout(() => {
            void executeSaveRef.current?.("auto");
          }, 3000);
        }
      }
    },
    [editable, writeLocalBackup]
  );

  function renderStatusIndicator() {
    switch (saveStatus) {
      case "saving":
        return (
          <span className="inline-flex items-center gap-1.5 text-[length:var(--text-caption)] font-medium text-status-warning">
            <span aria-hidden="true">●</span>
            <span>جاري الحفظ...</span>
          </span>
        );
      case "saved":
        return (
          <span className="inline-flex items-center gap-1.5 text-[length:var(--text-caption)] font-medium text-accent-calm">
            <span aria-hidden="true">●</span>
            <span>حُفظ تلقائياً</span>
          </span>
        );
      case "offline_backup":
        return (
          <span className="inline-flex items-center gap-1.5 text-[length:var(--text-caption)] font-medium text-status-warning">
            <span aria-hidden="true">●</span>
            <span>تعذّر الحفظ — محفوظ محلياً</span>
          </span>
        );
      case "conflict":
      case "error":
        return (
          <span className="inline-flex items-center gap-1.5 text-[length:var(--text-caption)] font-medium text-status-danger">
            <span aria-hidden="true">●</span>
            <span>تعذّر الحفظ على الخادم</span>
          </span>
        );
      case "dirty":
        return (
          <span className="inline-flex items-center gap-1.5 text-[length:var(--text-caption)] font-medium text-ink-secondary">
            <span aria-hidden="true">●</span>
            <span>تعديلات غير محفوظة…</span>
          </span>
        );
      default:
        return (
          <span className="text-[length:var(--text-caption)] text-ink-muted">
            مسودة جديدة
          </span>
        );
    }
  }

  const isPreviewExpanded = inspectorOpen && inspectorTab === "preview";

  return (
    <div className="space-y-5">
      {/* Top Editorial Editor Bar */}
      <div className="sticky top-[var(--nav-height)] z-20 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/studio/articles"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-control)] border border-border-control px-3 text-[length:var(--text-meta)] font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:bg-surface-subtle hover:text-ink-primary"
          >
            <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>المواد</span>
          </Link>

          <Badge variant="status" status={initialArticle.status} />

          <span className="text-[length:var(--text-caption)] text-ink-muted [font-variant-numeric:tabular-nums]">
            النسخة v{version}
          </span>

          <div aria-live="polite">{renderStatusIndicator()}</div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="studio"
            onClick={() => {
              setInspectorOpen(true);
              setInspectorTab("preview");
            }}
            icon={<Eye size={15} strokeWidth={1.5} aria-hidden="true" />}
          >
            معاينة
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="studio"
            onClick={() => setInspectorOpen((prev) => !prev)}
            icon={
              inspectorOpen ? (
                <PanelLeftClose size={15} strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <PanelLeftOpen size={15} strokeWidth={1.5} aria-hidden="true" />
              )
            }
          >
            {inspectorOpen ? "إخفاء الخصائص" : "الخصائص"}
          </Button>

          {editable ? (
            <Button
              type="button"
              variant="primary"
              size="studio"
              loading={saveStatus === "saving"}
              disabled={Boolean(conflictState)}
              onClick={() => {
                if (autosaveTimerRef.current) {
                  window.clearTimeout(autosaveTimerRef.current);
                }
                void executeSaveRef.current?.("manual");
              }}
              icon={<Save size={15} strokeWidth={1.75} aria-hidden="true" />}
            >
              حفظ المسودة
            </Button>
          ) : null}

          {/* Reserved disabled slot for Task #06 Workflow Transitions & Quality Gate */}
          <Button
            type="button"
            variant="secondary"
            size="studio"
            disabled
            disabledReason="انتقالات سير العمل وبوابة الجودة تُفعّل في المهمة #06."
            icon={
              <Send
                size={15}
                strokeWidth={1.5}
                className="rtl:-scale-x-100"
                aria-hidden="true"
              />
            }
          >
            إرسال للمراجعة
          </Button>
        </div>
      </div>

      {/* Read-only notice when editing not allowed */}
      {!editable ? (
        <div
          role="status"
          className="rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle px-4 py-3 text-[length:var(--text-meta)] text-ink-secondary"
        >
          تستعرض هذه المادة بوضع القراءة فقط نظراً لحالتها الحالية أو صلاحيات حسابك.
        </div>
      ) : null}

      {/* Optimistic Lock Conflict Banner */}
      {conflictState ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-callout)] border border-status-danger bg-surface-elevated p-4"
        >
          <div className="flex items-start gap-2.5 text-status-danger">
            <AlertTriangle
              size={18}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-[length:var(--text-meta)] font-semibold">
                تعارض في حفظ المسودة
              </p>
              <p className="text-[length:var(--text-caption)] text-ink-primary">
                {conflictState.message}
                {conflictState.currentVersion
                  ? ` (أحدث نسخة على الخادم: v${conflictState.currentVersion})`
                  : ""}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="primary"
            size="studio"
            icon={<RefreshCw size={15} strokeWidth={1.5} aria-hidden="true" />}
            onClick={() => {
              clearLocalBackup(articleId);
              setConflictState(null);
              router.refresh();
              if (typeof window !== "undefined") {
                window.location.reload();
              }
            }}
          >
            إعادة تحميل أحدث نسخة
          </Button>
        </div>
      ) : null}

      {/* Local Backup Recovery Banner */}
      {pendingRecovery && !conflictState ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-callout)] border border-status-warning bg-surface-subtle p-4"
        >
          <div className="space-y-0.5">
            <p className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
              توجد نسخة احتياطية محلية غير مرفوعة على الخادم
            </p>
            <p className="text-[length:var(--text-caption)] text-ink-secondary">
              حُفظت على هذا المتصفح أثناء تعذّر الاتصال بعنوان «{pendingRecovery.draft.title}».
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="compact"
              onClick={() => {
                clearLocalBackup(articleId);
                setPendingRecovery(null);
              }}
            >
              تجاهل
            </Button>
            <Button
              type="button"
              variant="primary"
              size="compact"
              onClick={() => {
                const recovered = pendingRecovery.draft;
                setDraft(recovered);
                latestDraftRef.current = recovered;
                setEditorResetKey((k) => k + 1);
                setPendingRecovery(null);
                setSaveStatus("dirty");
                pushToast({
                  message: "تمت استعادة النسخة المحلية.",
                  tone: "calm",
                });
              }}
            >
              استعادة النسخة المحلية
            </Button>
          </div>
        </div>
      ) : null}

      {/* Error Message Bar */}
      {saveMessage && saveStatus === "error" ? (
        <p
          role="alert"
          className="rounded-[var(--radius-callout)] border border-status-danger bg-surface-elevated px-4 py-3 text-[length:var(--text-meta)] text-status-danger"
        >
          {saveMessage}
        </p>
      ) : null}

      {/* Main Split Workspace: RTL Writing Canvas (Start/Right) + Collapsible Inspector Drawer */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Writing Canvas Column */}
        <div
          className={
            isPreviewExpanded
              ? "hidden"
              : inspectorOpen
                ? "lg:col-span-7 xl:col-span-7"
                : "lg:col-span-12"
          }
        >
          <div className="mx-auto max-w-[var(--measure-studio-editor)] space-y-5">
            <div>
              <label htmlFor="article-title-input" className="sr-only">
                عنوان المادة الرئيسي
              </label>
              <textarea
                id="article-title-input"
                rows={2}
                disabled={!editable}
                value={draft.title}
                onChange={(e) =>
                  updateDraft((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="اكتب عنوان المادة هنا..."
                className="w-full resize-none border-0 border-b border-border-hairline bg-transparent pb-3 font-article text-[length:var(--text-h1)] font-bold leading-[var(--leading-h1)] text-ink-primary placeholder:text-ink-muted focus:border-accent-primary focus:outline-none disabled:opacity-75"
              />
            </div>

            <TipTapCanvas
              key={editorResetKey}
              initialContentJson={draft.content_json}
              editable={editable}
              onChangeJson={(nextJson) =>
                updateDraft((prev) => ({ ...prev, content_json: nextJson }))
              }
            />
          </div>
        </div>

        {/* Collapsible Right-Side / End-Side Inspector Drawer */}
        {inspectorOpen ? (
          <div
            className={
              isPreviewExpanded
                ? "lg:col-span-12"
                : "lg:col-span-5 xl:col-span-5"
            }
          >
            <ArticleInspectorDrawer
              activeTab={inspectorTab}
              onTabChange={setInspectorTab}
              editable={editable}
              axes={axes}
              angles={angles}
              type={draft.type}
              title={draft.title}
              subtitle={draft.subtitle}
              excerpt={draft.excerpt}
              slug={draft.slug}
              readingTimeMin={readingTimeMin}
              axisIds={draft.axisIds}
              angleIds={draft.angleIds}
              tags={draft.tags}
              coverMedia={draft.coverMedia}
              typeData={draft.type_data}
              seoMeta={draft.seo_meta}
              sources={draft.sources}
              contentJson={draft.content_json}
              authorName={authorName}
              siteHostLabel={siteHostLabel}
              onChangeType={(type) =>
                updateDraft((prev) => ({ ...prev, type }))
              }
              onChangeSubtitle={(subtitle) =>
                updateDraft((prev) => ({ ...prev, subtitle }))
              }
              onChangeExcerpt={(excerpt) =>
                updateDraft((prev) => ({ ...prev, excerpt }))
              }
              onChangeSlug={(slug) =>
                updateDraft((prev) => ({ ...prev, slug }))
              }
              onToggleAxis={(axisId) =>
                updateDraft((prev) => ({
                  ...prev,
                  axisIds: prev.axisIds.includes(axisId)
                    ? prev.axisIds.filter((id) => id !== axisId)
                    : [...prev.axisIds, axisId],
                }))
              }
              onToggleAngle={(angleId) =>
                updateDraft((prev) => ({
                  ...prev,
                  angleIds: prev.angleIds.includes(angleId)
                    ? prev.angleIds.filter((id) => id !== angleId)
                    : [...prev.angleIds, angleId],
                }))
              }
              onChangeTags={(tags) =>
                updateDraft((prev) => ({ ...prev, tags }))
              }
              onChangeCoverMedia={(coverMedia) =>
                updateDraft((prev) => ({ ...prev, coverMedia }))
              }
              onChangeTypeData={(patch) =>
                updateDraft((prev) => ({
                  ...prev,
                  type_data: { ...prev.type_data, ...patch },
                }))
              }
              onChangeSeoMeta={(patch) =>
                updateDraft((prev) => ({
                  ...prev,
                  seo_meta: { ...prev.seo_meta, ...patch },
                }))
              }
              onChangeSources={(sources) =>
                updateDraft((prev) => ({ ...prev, sources }))
              }
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
