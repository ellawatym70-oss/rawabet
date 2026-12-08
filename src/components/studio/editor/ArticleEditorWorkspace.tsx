"use client";

import { useRefreshBrowserData } from "@/components/ui/BrowserData";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { LoadingLayout } from "@/components/ui/LoadingLayout";
import { openArticleEditingCopy } from "@/app/studio/articles/edition-actions";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Eye,
  FileCheck2,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import {
  deleteArticleAction,
  saveArticleDraftAction,
} from "@/app/studio/articles/actions";
import {
  addReviewNoteAction,
  publishArticleCorrectionAction,
  restoreArticleRevisionAction,
  toggleFactsReviewedAction,
  transitionArticleStatusAction,
  updateReviewNoteStatusAction,
} from "@/app/studio/articles/workflow-actions";
import {
  Badge,
  type EditorialArticleType,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import {
  canArchiveOrUnpublish,
  canDeleteArticle,
  canEditArticle,
  canPublishOrSchedule,
  canRecordPublicCorrection,
  canReviewFacts,
  canTransitionArticle,
  type ArticleStatus,
  type EditorialProfile,
} from "@/lib/auth/rbac";
import {
  calculateReadingTimeMinutes,
  extractPlainTextFromTipTap,
} from "@/lib/editorial/helpers";
import { evaluatePublishChecklist } from "@/lib/editorial/publish-gate";
import { classifyDraftRecovery, reconcileDraftSave } from "@/lib/editorial/draft-save";
import type {
  ArticleRevisionItem,
  ArticleSeoMeta,
  ArticleSourceInput,
  ArticleTypeData,
  AuthorAssignment,
  EditableArticlePayload,
  EditorialTeamOption,
  MediaAssetRow,
  ReviewNoteItem,
  TaxonomyAngle,
} from "@/lib/editorial/types";
import {
  ArticleInspectorDrawer,
  type InspectorTabKey,
} from "./ArticleInspectorDrawer";
const TipTapCanvas = dynamic(() => import("./TipTapCanvas").then(module => module.TipTapCanvas), {
  loading: () => <LoadingLayout label="جاري تحميل أدوات الكتابة…" />,
});

interface DraftSnapshot {
  type: EditorialArticleType;
  kicker: string;
  title: string;
  subtitle: string;
  excerpt: string;
  slug: string;
  content_json: Record<string, unknown>;
  coverMedia: MediaAssetRow | null;
  type_data: ArticleTypeData;
  seo_meta: ArticleSeoMeta;
  authors: AuthorAssignment[];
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
  isAuthorOrCreator: boolean;
  profile: EditorialProfile;
  angles: TaxonomyAngle[];
  teamMembers: EditorialTeamOption[];
  authorName: string;
  siteHostLabel: string;
}

function getBackupStorageKey(articleId: string | null): string {
  return `rawabet:draft:${articleId || "new"}`;
}

function toLocalDatetimeInputValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

export function ArticleEditorWorkspace({
  mode,
  initialArticle,
  editable,
  isAuthorOrCreator,
  profile,
  angles,
  teamMembers,
  authorName,
  siteHostLabel,
}: ArticleEditorWorkspaceProps) {
  const refresh = useRefreshBrowserData();
  const router = useRouter();
  const { pushToast } = useToast();

  const [articleId, setArticleId] = useState<string | null>(
    mode === "edit" ? initialArticle.id : null
  );
  const [status, setStatus] = useState<ArticleStatus>(initialArticle.status);
  const [publishedAt, setPublishedAt] = useState<string | null>(
    initialArticle.published_at
  );
  const [scheduledAt, setScheduledAt] = useState<string | null>(
    initialArticle.scheduled_at
  );
  const [factsReviewed, setFactsReviewed] = useState<boolean>(
    initialArticle.facts_reviewed
  );
  const [factsReviewedAt, setFactsReviewedAt] = useState<string | null>(
    initialArticle.facts_reviewed_at
  );
  const [reviewNotes, setReviewNotes] = useState<ReviewNoteItem[]>(
    initialArticle.reviewNotes
  );
  const [revisions, setRevisions] = useState<ArticleRevisionItem[]>(
    initialArticle.revisions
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
  const recoveryVersion = mode === "create" && !articleId ? null : version;
  const recoveryKind = classifyDraftRecovery(pendingRecovery, recoveryVersion);
  const [editorResetKey, setEditorResetKey] = useState(0);

  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTabKey>("editorial");

  // Workflow modals & busy flags
  const [workflowBusy, setWorkflowBusy] = useState(false);
  const [togglingFacts, setTogglingFacts] = useState(false);
  const [submittingNote, setSubmittingNote] = useState(false);
  const [restoringRevisionId, setRestoringRevisionId] = useState<string | null>(
    null
  );
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleDatetime, setScheduleDatetime] = useState(
    toLocalDatetimeInputValue(initialArticle.scheduled_at)
  );
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [reviewPin, setReviewPin] = useState("");
  const reviewTarget = useRef<{ articleId: string; version: number } | null>(null);
  const [correctionModalOpen, setCorrectionModalOpen] = useState(false);
  const [correctionSummary, setCorrectionSummary] = useState("");
  const [isPublicCorrection, setIsPublicCorrection] = useState(true);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingArticle, setDeletingArticle] = useState(false);

  const effectiveEditable =
    editable &&
    canEditArticle(profile, initialArticle.created_by, status, isAuthorOrCreator);

  const canSwitchType =
    status === "draft" || status === "pitch" || status === "changes_requested";

  // Draft fields state
  const serverDraft = useMemo<DraftSnapshot>(() => ({
    type: initialArticle.type,
    kicker: initialArticle.kicker ?? "",
    title: initialArticle.title,
    subtitle: initialArticle.subtitle,
    excerpt: initialArticle.excerpt,
    slug: initialArticle.slug,
    content_json: initialArticle.content_json,
    coverMedia: initialArticle.coverMedia,
    type_data: initialArticle.type_data,
    seo_meta: initialArticle.seo_meta,
    authors: initialArticle.authors ?? [],
    angleIds: initialArticle.angleIds,
    tags: initialArticle.tags,
    sources: initialArticle.sources,
  }), [initialArticle]);
  const [draft, setDraft] = useState<DraftSnapshot>(serverDraft);

  const [readingTimeMin, setReadingTimeMin] = useState<number>(
    initialArticle.reading_time_min
  );

  // Refs to guarantee single sequential save queue and fresh snapshot access
  const latestDraftRef = useRef(draft);
  const latestArticleIdRef = useRef(articleId);
  const latestVersionRef = useRef(version);
  const isSavingRef = useRef(false);
  const activeSavePromiseRef = useRef<Promise<boolean> | null>(null);
  const isDirtyRef = useRef(false);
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
    if (!effectiveEditable || typeof window === "undefined") return;
    const key = getBackupStorageKey(mode === "edit" ? initialArticle.id : null);
    const timer = window.setTimeout(() => {
      if (isDirtyRef.current) return;
      try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return;
        const parsed = JSON.parse(raw) as StoredLocalBackup;
        const recovery = classifyDraftRecovery(parsed, mode === "create" ? null : initialArticle.version, serverDraft);
        if (recovery === "unchanged") {
          window.localStorage.removeItem(key);
          setPendingRecovery(null);
        } else if (recovery !== "invalid") {
          setPendingRecovery(parsed);
        }
      } catch {
        // Storage may be blocked or the saved data may be unreadable.
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [effectiveEditable, initialArticle.id, initialArticle.version, mode, serverDraft]);

  const writeLocalBackup = useCallback(
    (snapshot: DraftSnapshot, currentId: string | null, currentVer: number) => {
      if (!effectiveEditable || typeof window === "undefined") return;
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
    [effectiveEditable]
  );

  const clearLocalBackup = useCallback((currentId: string | null) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(getBackupStorageKey(currentId));
    } catch {
      // Ignore
    }
  }, []);

  const executeSaveRef = useRef<
    ((trigger: "auto" | "manual") => Promise<boolean>) | null
  >(null);

  async function runSave(trigger: "auto" | "manual"): Promise<boolean> {
    if (!effectiveEditable) return false;
    if (conflictRef.current) return false;

    const currentDraft = latestDraftRef.current;
    if (!currentDraft.title.trim()) {
      if (trigger === "manual") {
        setSaveStatus("error");
        setSaveMessage("عنوان المادة مطلوب قبل الحفظ.");
      }
      return false;
    }

    if (isSavingRef.current && activeSavePromiseRef.current) {
      pendingQueuedSaveRef.current = true;
      return activeSavePromiseRef.current;
    }

    isSavingRef.current = true;
    setSaveStatus("saving");
    setSaveMessage(null);

    const targetId = latestArticleIdRef.current;
    const targetVersion = latestVersionRef.current;

    const saveTask = (async (): Promise<boolean> => {
      try {
        const res = await saveArticleDraftAction({
          id: targetId ?? undefined,
          expectedVersion: targetId ? targetVersion : undefined,
          type: currentDraft.type,
          kicker: currentDraft.kicker,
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
          authors: currentDraft.authors.map((a, idx) => ({
            user_id: a.user_id,
            author_role: a.author_role,
            sort_order: idx,
          })),
          axisIds: [],
          angleIds: currentDraft.angleIds,
          tags: currentDraft.tags,
          sources: currentDraft.sources,
        });

        if (!res.ok) {
          if (res.code === "CONFLICT") {
            writeLocalBackup(latestDraftRef.current, targetId, targetVersion);
            setConflictState({
              message:
                res.error ??
                "تم تحديث هذه المسودة من قِبل محرر آخر أثناء تعديلك.",
              currentVersion: res.currentVersion,
            });
            setSaveStatus("conflict");
            setSaveMessage(res.error ?? null);
            pendingQueuedSaveRef.current = false;
            return false;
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
            return false;
          }

          writeLocalBackup(latestDraftRef.current, targetId, targetVersion);
          setSaveStatus("offline_backup");
          setSaveMessage(
            res.error ?? "تعذّر الحفظ على الخادم؛ التغييرات محفوظة محلياً."
          );
          return false;
        }

        const nextId = res.articleId ?? targetId;
        const nextVersion = res.version ?? targetVersion;

        if (!targetId && nextId && typeof window !== "undefined") {
          window.history.replaceState(null, "", `/studio/articles/${nextId}`);
        }

        latestArticleIdRef.current = nextId ?? null;
        latestVersionRef.current = nextVersion;
        setArticleId(nextId ?? null);
        setVersion(nextVersion);

        const { draft: syncedDraft, hasPendingEdits } = reconcileDraftSave(
          currentDraft,
          latestDraftRef.current,
          res
        );
        latestDraftRef.current = syncedDraft;
        setDraft(syncedDraft);

        isDirtyRef.current = hasPendingEdits;
        setSaveMessage(null);
        clearLocalBackup(targetId);

        if (hasPendingEdits) {
          writeLocalBackup(syncedDraft, nextId, nextVersion);
          pendingQueuedSaveRef.current = true;
          setSaveStatus("dirty");
          return true;
        }

        if (typeof res.readingTimeMin === "number") {
          setReadingTimeMin(res.readingTimeMin);
        }
        setSaveStatus("saved");
        if (trigger === "manual") {
          pushToast({ message: "تم حفظ المسودة.", tone: "calm" });
        }
        return true;
      } catch {
        writeLocalBackup(
          latestDraftRef.current,
          latestArticleIdRef.current,
          latestVersionRef.current
        );
        setSaveStatus("offline_backup");
        setSaveMessage("تعذّر الاتصال؛ النسخة محفوظة محلياً وستُرفع تلقائياً.");
        return false;
      } finally {
        isSavingRef.current = false;
        activeSavePromiseRef.current = null;
        if (pendingQueuedSaveRef.current && !conflictRef.current) {
          pendingQueuedSaveRef.current = false;
          window.setTimeout(() => {
            void executeSaveRef.current?.("auto");
          }, 300);
        }
      }
    })();

    activeSavePromiseRef.current = saveTask;
    return saveTask;
  }

  useEffect(() => {
    executeSaveRef.current = runSave;
  });

  // Automatic retry when network comes back online
  useEffect(() => {
    if (!effectiveEditable || typeof window === "undefined") return;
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
  }, [effectiveEditable, saveStatus]);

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

      if (effectiveEditable && !conflictRef.current) {
        writeLocalBackup(
          next,
          latestArticleIdRef.current,
          latestVersionRef.current
        );
        isDirtyRef.current = true;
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
    [effectiveEditable, writeLocalBackup]
  );

  const plainText = extractPlainTextFromTipTap(draft.content_json);
  const checklist = evaluatePublishChecklist({
    title: draft.title,
    excerpt: draft.excerpt,
    type: draft.type,
    contentText: plainText,
    contentJson: draft.content_json,
    coverMediaId: draft.coverMedia?.id ?? null,
    coverAltText: draft.coverMedia?.alt_text ?? null,
    typeData: draft.type_data,
    sources: draft.sources,
    factsReviewed,
    hasAuthor: draft.authors.length > 0 || initialArticle.hasAuthor,
  });

  async function handleConfirmDeleteArticle() {
    if (!articleId) return;
    setDeletingArticle(true);
    try {
      const res = await deleteArticleAction(articleId);
      if (!res.ok) {
        pushToast({
          message: res.error ?? "تعذّر حذف المادة.",
          tone: "danger",
        });
        return;
      }
      clearLocalBackup(articleId);
      setDeleteModalOpen(false);
      pushToast({ message: "نُقلت المادة إلى سلة المهملات.", tone: "calm" });
      router.push("/studio/articles");
      refresh();
    } finally {
      setDeletingArticle(false);
    }
  }

  async function ensureSavedBeforeWorkflow(): Promise<{
    ok: boolean;
    articleId: string | null;
    version: number;
  }> {
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }

    if (activeSavePromiseRef.current) {
      await activeSavePromiseRef.current;
    }

    const needsSave =
      effectiveEditable &&
      (!latestArticleIdRef.current ||
        isDirtyRef.current ||
        saveStatus === "dirty" ||
        saveStatus === "offline_backup" ||
        saveStatus === "error");

    if (needsSave) {
      const saved = await runSave("manual");
      if (!saved) {
        return {
          ok: false,
          articleId: latestArticleIdRef.current,
          version: latestVersionRef.current,
        };
      }
    }

    return {
      ok: Boolean(latestArticleIdRef.current),
      articleId: latestArticleIdRef.current,
      version: latestVersionRef.current,
    };
  }

  async function openPublicationConfirmation(nextStatus: "published" | "scheduled") {
    setWorkflowBusy(true);
    try {
      const synced = await ensureSavedBeforeWorkflow();
      if (!synced.ok || !synced.articleId) return;
      reviewTarget.current = { articleId: synced.articleId, version: synced.version };
      setReviewPin("");
      if (nextStatus === "published") setPublishModalOpen(true);
      else setScheduleModalOpen(true);
    } finally {
      setWorkflowBusy(false);
    }
  }

  async function handleTransition(
    nextStatus: ArticleStatus,
    extra?: { reviewNote?: string; scheduledAt?: string; reviewPin?: string }
  ) {
    setWorkflowBusy(true);
    if (extra?.reviewPin) setReviewPin("");
    try {
      const isPublication = nextStatus === "published" || nextStatus === "scheduled";
      const synced = isPublication ? reviewTarget.current : await ensureSavedBeforeWorkflow();
      if (!synced?.articleId || ("ok" in synced && !synced.ok)) return;

      const res = await transitionArticleStatusAction({
        articleId: synced.articleId,
        expectedVersion: synced.version,
        nextStatus,
        reviewNote: extra?.reviewNote,
        scheduledAt: extra?.scheduledAt,
        reviewPin: extra?.reviewPin,
      });

      if (!res.ok) {
        if (res.code === "CONFLICT") {
          setConflictState({
            message:
              res.error ?? "تعارض في النسخة الحالية مع تعديل محرر آخر.",
            currentVersion: res.currentVersion,
          });
          setSaveStatus("conflict");
          return;
        }
        if (res.code === "QUALITY_GATE") {
          setInspectorOpen(true);
          setInspectorTab("review");
          setPublishModalOpen(false);
          pushToast({
            message: res.error ?? "استكمل بنود بوابة الجودة قبل النشر.",
            tone: "warning",
          });
          return;
        }
        pushToast({
          message: res.error ?? "تعذّر تحديث حالة المادة.",
          tone: "danger",
        });
        return;
      }

      if (res.status) setStatus(res.status);
      if (typeof res.version === "number") {
        setVersion(res.version);
        latestVersionRef.current = res.version;
      }
      if (res.publishedAt !== undefined) setPublishedAt(res.publishedAt ?? null);
      if (res.scheduledAt !== undefined) {
        setScheduledAt(res.scheduledAt);
        setScheduleDatetime(toLocalDatetimeInputValue(res.scheduledAt));
      }
      if (res.revision) {
        const addedRev = res.revision;
        setRevisions((prev) => [addedRev, ...prev]);
      }
      if (res.note) {
        const addedNote = res.note;
        setReviewNotes((prev) => [addedNote, ...prev]);
      }

      setScheduleModalOpen(false);
      setPublishModalOpen(false);

      const toastByStatus: Partial<Record<ArticleStatus, string>> = {
        in_review: "أُرسلت المادة إلى المراجعة.",
        changes_requested: "أُعيدت المادة مع ملاحظة تعديل.",
        ready: "تم اعتماد جاهزية المادة.",
        scheduled: "تمت جدولة نشر المادة.",
        published: "تم نشر المادة على المنصة.",
        draft: "أُعيدت المادة إلى حالة مسودة.",
        archived: "تمت أرشفة المادة.",
      };
      pushToast({
        message: toastByStatus[nextStatus] ?? "تم تحديث حالة المادة.",
        tone: "calm",
      });
      refresh();
    } finally {
      setWorkflowBusy(false);
    }
  }

  async function handlePublishCorrection() {
    setWorkflowBusy(true);
    try {
      const synced = await ensureSavedBeforeWorkflow();
      if (!synced.ok || !synced.articleId) return;

      const res = await publishArticleCorrectionAction({
        articleId: synced.articleId,
        changeSummary: correctionSummary,
        isPublicCorrection,
      });

      if (!res.ok) {
        pushToast({
          message: res.error ?? "تعذّر تسجيل التصحيح.",
          tone: "danger",
        });
        return;
      }

      if (typeof res.version === "number") {
        setVersion(res.version);
        latestVersionRef.current = res.version;
      }
      if (res.revision) {
        const addedRev = res.revision;
        setRevisions((prev) => [addedRev, ...prev]);
      }
      setCorrectionModalOpen(false);
      setCorrectionSummary("");
      pushToast({
        message: isPublicCorrection
          ? "تم تسجيل التصحيح العلني في سجل النسخ."
          : "تم حفظ نسخة مراجعة للمادة المنشورة.",
        tone: "calm",
      });
      refresh();
    } finally {
      setWorkflowBusy(false);
    }
  }

  async function handleToggleFactsReviewed(next: boolean) {
    setTogglingFacts(true);
    try {
      const synced = await ensureSavedBeforeWorkflow();
      if (!synced.ok || !synced.articleId) return;

      const res = await toggleFactsReviewedAction({
        articleId: synced.articleId,
        expectedVersion: synced.version,
        reviewed: next,
      });

      if (!res.ok) {
        if (res.code === "CONFLICT") {
          setConflictState({
            message: res.error ?? "تعارض في النسخة الحالية.",
            currentVersion: res.currentVersion,
          });
          return;
        }
        pushToast({
          message: res.error ?? "تعذّر تحديث حالة تدقيق الحقائق.",
          tone: "danger",
        });
        return;
      }

      setFactsReviewed(next);
      setFactsReviewedAt(next ? new Date().toISOString() : null);
      if (typeof res.version === "number") {
        setVersion(res.version);
        latestVersionRef.current = res.version;
      }
      pushToast({
        message: next
          ? "تم اعتماد تدقيق الحقائق والمصادر."
          : "تم إلغاء اعتماد تدقيق الحقائق.",
        tone: "calm",
      });
      refresh();
    } finally {
      setTogglingFacts(false);
    }
  }

  async function handleAddReviewNote(body: string): Promise<boolean> {
    if (!articleId) return false;
    setSubmittingNote(true);
    try {
      const res = await addReviewNoteAction({ articleId, body });
      if (!res.ok || !res.note) {
        pushToast({
          message: res.error ?? "تعذّر إضافة الملاحظة.",
          tone: "danger",
        });
        return false;
      }
      const added = res.note;
      setReviewNotes((prev) => [added, ...prev]);
      pushToast({ message: "أُضيفت ملاحظة المراجعة.", tone: "calm" });
      return true;
    } finally {
      setSubmittingNote(false);
    }
  }

  async function handleUpdateReviewNoteStatus(
    noteId: string,
    nextStatus: "resolved" | "dismissed"
  ) {
    if (!articleId) return;
    const res = await updateReviewNoteStatusAction({
      articleId,
      noteId,
      nextStatus,
    });
    if (!res.ok) {
      pushToast({
        message: res.error ?? "تعذّر تحديث حالة الملاحظة.",
        tone: "danger",
      });
      return;
    }
    setReviewNotes((prev) =>
      prev.map((n) => (n.id === noteId ? { ...n, status: nextStatus } : n))
    );
    pushToast({
      message:
        nextStatus === "resolved"
          ? "تم وضع علامة المعالجة على الملاحظة."
          : "تم استبعاد الملاحظة.",
      tone: "calm",
    });
  }

  async function handleRestoreRevision(revisionId: string) {
    if (!articleId) return;
    setRestoringRevisionId(revisionId);
    try {
      const res = await restoreArticleRevisionAction({
        articleId,
        revisionId,
        expectedVersion: latestVersionRef.current,
      });
      if (!res.ok) {
        if (res.code === "CONFLICT") {
          setConflictState({
            message: res.error ?? "تعارض في النسخة الحالية.",
            currentVersion: res.currentVersion,
          });
          return;
        }
        pushToast({
          message: res.error ?? "تعذّر استعادة النسخة التاريخية.",
          tone: "danger",
        });
        return;
      }
      if (typeof res.version === "number") {
        setVersion(res.version);
        latestVersionRef.current = res.version;
      }
      if (res.restored) {
        const restoredSnapshot: DraftSnapshot = {
          ...latestDraftRef.current,
          title: res.restored.title,
          subtitle: res.restored.subtitle,
          excerpt: res.restored.excerpt,
          content_json: res.restored.content_json,
        };
        latestDraftRef.current = restoredSnapshot;
        setDraft(restoredSnapshot);
        setReadingTimeMin(res.restored.readingTimeMin);
        setEditorResetKey((k) => k + 1);
        setSaveStatus("saved");
      }
      pushToast({ message: "تمت استعادة النسخة المختارة.", tone: "calm" });
      refresh();
    } finally {
      setRestoringRevisionId(null);
    }
  }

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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/studio/articles"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-control)] border border-border-control px-3 text-[length:var(--text-meta)] font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:bg-surface-subtle hover:text-ink-primary"
          >
            <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>المواد</span>
          </Link>

          <Badge variant="contentType" articleType={draft.type} />
          <Badge variant="status" status={status} />

          {initialArticle.is_demo ? (
            <span className="inline-flex items-center rounded-[var(--radius-pill)] border border-status-warning bg-surface-subtle px-2 py-0.5 text-[length:var(--text-caption)] font-medium text-status-warning">
              تجريبي
            </span>
          ) : null}

          <span className="text-[length:var(--text-caption)] text-ink-muted [font-variant-numeric:tabular-nums]">
            النسخة v{version}
          </span>

          {status === "scheduled" && scheduledAt ? (
            <span className="text-[length:var(--text-caption)] text-status-warning">
              مجدولة:{" "}
              {new Intl.DateTimeFormat("ar-EG", {
                dateStyle: "medium",
                timeStyle: "short",
              }).format(new Date(scheduledAt))}
            </span>
          ) : null}

          {status === "published" && publishedAt ? (
            <span className="text-[length:var(--text-caption)] text-accent-calm">
              نُشرت:{" "}
              {new Intl.DateTimeFormat("ar-EG", {
                dateStyle: "medium",
              }).format(new Date(publishedAt))}
            </span>
          ) : null}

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

          {articleId && (status === "published" || status === "scheduled") &&
              ["admin", "editor_in_chief", "editor"].includes(profile.role) && (
            <Button type="button" variant="secondary" size="studio" loading={workflowBusy} onClick={async () => {
              setWorkflowBusy(true);
              try {
                const result = await openArticleEditingCopy(articleId);
                if (result.id) router.push(`/studio/articles/${result.id}`);
                else pushToast({ message: result.error ?? "تعذّر فتح نسخة التعديل.", tone: "danger" });
              } catch {
                pushToast({ message: "تعذّر فتح نسخة التعديل.", tone: "danger" });
              } finally {
                setWorkflowBusy(false);
              }
            }}>فتح نسخة للتعديل</Button>
          )}

          {effectiveEditable ? (
            <Button
              type="button"
              variant="secondary"
              size="studio"
              loading={saveStatus === "saving"}
              disabled={Boolean(conflictState) || workflowBusy}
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

          {/* RBAC Workflow Actions */}
          {(status === "pitch" ||
            status === "draft" ||
            status === "changes_requested") &&
          canTransitionArticle(
            profile,
            status,
            "in_review",
            isAuthorOrCreator
          ) ? (
            <Button
              type="button"
              variant="primary"
              size="studio"
              loading={workflowBusy}
              disabled={Boolean(conflictState)}
              onClick={() => handleTransition("in_review")}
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
          ) : null}

          {status === "in_review" &&
          canTransitionArticle(profile, status, "ready", isAuthorOrCreator) ? (
            <Button
              type="button"
              variant="secondary"
              size="studio"
              loading={workflowBusy}
              disabled={Boolean(conflictState)}
              onClick={() => handleTransition("ready")}
              icon={
                <FileCheck2 size={15} strokeWidth={1.5} aria-hidden="true" />
              }
            >
              اعتماد للجاهزية
            </Button>
          ) : null}

          {(status === "in_review" ||
            status === "ready" ||
            status === "scheduled") &&
          canPublishOrSchedule(profile) ? (
            <>
              {status !== "scheduled" ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="studio"
                  disabled={workflowBusy || Boolean(conflictState)}
                  onClick={() => {
                    if (!scheduleDatetime) {
                      const tomorrow = new Date(Date.now() + 86400000);
                      setScheduleDatetime(
                        toLocalDatetimeInputValue(tomorrow.toISOString())
                      );
                    }
                    void openPublicationConfirmation("scheduled");
                  }}
                  icon={
                    <CalendarClock
                      size={15}
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  }
                >
                  جدولة
                </Button>
              ) : null}
              <Button
                type="button"
                variant="primary"
                size="studio"
                disabled={workflowBusy || Boolean(conflictState)}
                onClick={() => void openPublicationConfirmation("published")}
                icon={
                  <CheckCircle2
                    size={15}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                }
              >
                نشر الآن
              </Button>
            </>
          ) : null}

          {status === "scheduled" &&
          canTransitionArticle(profile, status, "draft", isAuthorOrCreator) ? (
            <Button
              type="button"
              variant="ghost"
              size="studio"
              loading={workflowBusy}
              disabled={Boolean(conflictState)}
              onClick={() => handleTransition("draft")}
            >
              إلغاء الجدولة
            </Button>
          ) : null}

          {status === "published" && canRecordPublicCorrection(profile) ? (
            <Button
              type="button"
              variant="secondary"
              size="studio"
              disabled={workflowBusy || Boolean(conflictState)}
              onClick={() => setCorrectionModalOpen(true)}
              icon={
                <FileCheck2 size={15} strokeWidth={1.5} aria-hidden="true" />
              }
            >
              تسجيل تصحيح منشور
            </Button>
          ) : null}

          {status === "published" && canArchiveOrUnpublish(profile) ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="studio"
                loading={workflowBusy}
                disabled={Boolean(conflictState)}
                onClick={() => handleTransition("draft")}
              >
                إلغاء النشر
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="studio"
                loading={workflowBusy}
                disabled={Boolean(conflictState)}
                onClick={() => handleTransition("archived")}
                icon={<Archive size={15} strokeWidth={1.5} aria-hidden="true" />}
              >
                أرشفة
              </Button>
            </>
          ) : null}

          {status === "archived" && canArchiveOrUnpublish(profile) ? (
            <Button
              type="button"
              variant="secondary"
              size="studio"
              loading={workflowBusy}
              disabled={Boolean(conflictState)}
              onClick={() => handleTransition("draft")}
            >
              استعادة كمسودة
            </Button>
          ) : null}

          {articleId &&
          canDeleteArticle(profile, initialArticle.created_by, status) ? (
            <Button
              type="button"
              variant="ghost"
              size="studio"
              disabled={workflowBusy || Boolean(conflictState)}
              onClick={() => setDeleteModalOpen(true)}
              aria-label="حذف المادة"
              icon={<Trash2 size={15} strokeWidth={1.5} aria-hidden="true" />}
            >
              حذف
            </Button>
          ) : null}
        </div>
      </div>

      {/* Read-only notice when editing not allowed */}
      {!effectiveEditable ? (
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
              setConflictState(null);
              refresh();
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
              {recoveryKind === "version-mismatch"
                ? "تختلف النسخة المحلية عن إصدار الخادم الحالي. نزّلها لمراجعة التعديلات يدوياً."
                : "يمكنك استعادة التعديلات المحفوظة في هذا المتصفح ومتابعة التحرير."}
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
                const currentVersion = latestArticleIdRef.current ? latestVersionRef.current : null;
                if (classifyDraftRecovery(pendingRecovery, currentVersion) === "version-mismatch") {
                  const file = new Blob([JSON.stringify(pendingRecovery, null, 2)], {
                    type: "application/json",
                  });
                  const url = URL.createObjectURL(file);
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = "rawabet-draft-backup.json";
                  link.click();
                  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                  return;
                }
                const raw = pendingRecovery.draft;
                const recovered = {
                  ...latestDraftRef.current,
                  ...raw,
                  kicker: typeof raw.kicker === "string" ? raw.kicker : "",
                  authors:
                    Array.isArray(raw.authors) && raw.authors.length > 0
                      ? raw.authors
                      : latestDraftRef.current.authors,
                };
                updateDraft(() => recovered);
                setEditorResetKey((k) => k + 1);
                setPendingRecovery(null);
                pushToast({
                  message: "تمت استعادة النسخة المحلية.",
                  tone: "calm",
                });
              }}
            >
              {recoveryKind === "version-mismatch" ? "تنزيل النسخة المحلية" : "استعادة النسخة المحلية"}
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
                disabled={!effectiveEditable}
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
              editable={effectiveEditable}
              articleType={draft.type}
              articleId={articleId}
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
              editable={effectiveEditable}
              canSwitchType={canSwitchType}
              articleId={articleId}
              status={status}
              angles={angles}
              teamMembers={teamMembers}
              type={draft.type}
              kicker={draft.kicker}
              title={draft.title}
              subtitle={draft.subtitle}
              excerpt={draft.excerpt}
              slug={draft.slug}
              readingTimeMin={readingTimeMin}
              authors={draft.authors}
              angleIds={draft.angleIds}
              tags={draft.tags}
              coverMedia={draft.coverMedia}
              typeData={draft.type_data}
              seoMeta={draft.seo_meta}
              sources={draft.sources}
              contentJson={draft.content_json}
              authorName={authorName}
              siteHostLabel={siteHostLabel}
              factsReviewed={factsReviewed}
              factsReviewedAt={factsReviewedAt}
              canToggleFactsReviewed={canReviewFacts(profile)}
              togglingFacts={togglingFacts}
              onToggleFactsReviewed={handleToggleFactsReviewed}
              checklist={checklist}
              reviewNotes={reviewNotes}
              submittingNote={submittingNote}
              onAddReviewNote={handleAddReviewNote}
              onUpdateReviewNoteStatus={handleUpdateReviewNoteStatus}
              revisions={revisions}
              restoringRevisionId={restoringRevisionId}
              onRestoreRevision={handleRestoreRevision}
              onChangeType={(type) =>
                updateDraft((prev) => ({ ...prev, type }))
              }
              onChangeKicker={(kicker) =>
                updateDraft((prev) => ({ ...prev, kicker }))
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
              onChangeAuthors={(authors) =>
                updateDraft((prev) => ({ ...prev, authors }))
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

      {/* Modal 2: Schedule Publish Date */}
      <Modal
        open={scheduleModalOpen}
        onOpenChange={setScheduleModalOpen}
        title="جدولة نشر المادة"
        description="يتحقق النظام من استيفاء جميع بنود بوابة الجودة قبل تفعيل الجدولة."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="studio"
              onClick={() => setScheduleModalOpen(false)}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="primary"
              size="studio"
              loading={workflowBusy}
              disabled={!scheduleDatetime || !checklist.canPublish || reviewPin.length !== 8}
              disabledReason={
                !checklist.canPublish
                  ? "أكمل بنود بوابة الجودة في تبويب «المراجعة والنسخ» أولاً."
                  : undefined
              }
              onClick={() =>
                handleTransition("scheduled", {
                  scheduledAt: new Date(scheduleDatetime).toISOString(),
                  reviewPin,
                })
              }
            >
              اعتماد الجدولة
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {!checklist.canPublish ? (
            <p
              role="alert"
              className="rounded-[var(--radius-control)] border border-status-warning bg-surface-subtle p-3 text-[length:var(--text-caption)] text-status-warning"
            >
              توجد بنود إلزامية غير مكتملة في بوابة الجودة قبل النشر.
            </p>
          ) : null}
          <FormField htmlFor="schedule-datetime-input" label="تاريخ ووقت النشر">
            <Input
              id="schedule-datetime-input"
              type="datetime-local"
              density="studio"
              value={scheduleDatetime}
              onChange={(e) => setScheduleDatetime(e.target.value)}
            />
          </FormField>
          <FormField htmlFor="schedule-review-pin" label="رمز المراجعة">
            <Input id="schedule-review-pin" type="password" inputMode="numeric" maxLength={8}
              density="studio" value={reviewPin} onChange={(event) => setReviewPin(event.target.value)} />
            <Link href="/studio/review/setup" className="underline">إعداد رمز المراجعة</Link>
          </FormField>
        </div>
      </Modal>

      {/* Modal 3: Publish Quality Gate Confirmation */}
      <Modal
        open={publishModalOpen}
        onOpenChange={setPublishModalOpen}
        title="مراجعة بوابة الجودة قبل النشر"
        description="يتعذّر نشر أي مادة ما لم تستوفِ كافة المعايير التحريرية وتوثيق المصادر."
        size="md"
        footer={
          <div className="flex flex-wrap justify-between gap-2">
            <Button
              type="button"
              variant="secondary"
              size="studio"
              onClick={() => {
                setPublishModalOpen(false);
                setInspectorOpen(true);
                setInspectorTab("review");
              }}
            >
              فتح تبويب المراجعة والنسخ
            </Button>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="studio"
                onClick={() => setPublishModalOpen(false)}
              >
                إغلاق
              </Button>
              <Button
                type="button"
                variant="primary"
                size="studio"
                loading={workflowBusy}
                disabled={!checklist.canPublish || reviewPin.length !== 8}
                disabledReason={
                  !checklist.canPublish
                    ? "النشر محجوب حتى تكتمل البنود الإلزامية في القائمة."
                    : undefined
                }
                onClick={() => handleTransition("published", { reviewPin })}
              >
                تأكيد النشر الآن
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-3">
          <FormField htmlFor="publish-review-pin" label="رمز المراجعة">
            <Input id="publish-review-pin" type="password" inputMode="numeric" maxLength={8}
              density="studio" value={reviewPin} onChange={(event) => setReviewPin(event.target.value)} />
            <Link href="/studio/review/setup" className="underline">إعداد رمز المراجعة</Link>
          </FormField>
          {!checklist.canPublish ? (
            <div
              role="alert"
              className="rounded-[var(--radius-control)] border border-status-warning bg-surface-subtle p-3 text-[length:var(--text-meta)] text-status-warning"
            >
              لا يمكن نشر هذه المادة الآن؛ استكمل البنود غير المكتملة أدناه.
            </div>
          ) : (
            <div
              role="status"
              className="rounded-[var(--radius-control)] border border-accent-calm bg-surface-subtle p-3 text-[length:var(--text-meta)] text-accent-calm"
            >
              جميع البنود الإلزامية مستوفاة. عند التأكيد تُحفظ لقطة نسخة وتُنشر المادة فوراً.
            </div>
          )}

          <ul className="space-y-1.5">
            {checklist.items
              .filter((item) => item.required)
              .map((item) => (
                <li
                  key={item.key}
                  className="flex items-center justify-between gap-2 rounded-[var(--radius-control)] border border-border-hairline px-3 py-2 text-[length:var(--text-caption)]"
                >
                  <span className="text-ink-primary">{item.label}</span>
                  <span
                    className={
                      item.passed
                        ? "font-medium text-accent-calm"
                        : "font-medium text-status-warning"
                    }
                  >
                    {item.passed ? "مكتمل" : "غير مكتمل"}
                  </span>
                </li>
              ))}
          </ul>
        </div>
      </Modal>

      {/* Modal 4: Public Correction Revision */}
      <Modal
        open={correctionModalOpen}
        onOpenChange={setCorrectionModalOpen}
        title="تسجيل تصحيح على مادة منشورة"
        description="تُحفظ نسخة جديدة من المادة وتُعرض ملاحظة الشفافية في سجل التصحيحات."
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="studio"
              onClick={() => setCorrectionModalOpen(false)}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="primary"
              size="studio"
              loading={workflowBusy}
              disabled={correctionSummary.trim().length < 5}
              onClick={handlePublishCorrection}
            >
              حفظ وتسجيل التصحيح
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <FormField
            htmlFor="correction-summary-input"
            label="ملخص التصحيح أو التحديث (5 أحرف على الأقل)"
          >
            <Textarea
              id="correction-summary-input"
              density="studio"
              rows={3}
              value={correctionSummary}
              onChange={(e) => setCorrectionSummary(e.target.value)}
              placeholder="مثال: تصحيح رقم العينة في دراسة جامعة القاهرة وتحديث رابط المصدر."
            />
          </FormField>

          <label className="flex cursor-pointer items-center gap-2.5 text-[length:var(--text-meta)] text-ink-primary">
            <input
              type="checkbox"
              checked={isPublicCorrection}
              onChange={(e) => setIsPublicCorrection(e.target.checked)}
              className="h-4 w-4 accent-accent-primary"
            />
            <span>اعتماد كتعديل وتصحيح علني ظاهر للقرّاء</span>
          </label>
        </div>
      </Modal>

      {/* Modal 5: Confirm Article Deletion */}
      <Modal
        open={deleteModalOpen}
        onOpenChange={setDeleteModalOpen}
        title="نقل المادة إلى سلة المهملات"
        description="تختفي المادة من الموقع فورًا، ويمكن استعادتها كمسودة خلال 30 يومًا."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="studio"
              onClick={() => setDeleteModalOpen(false)}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="danger"
              size="studio"
              loading={deletingArticle}
              onClick={handleConfirmDeleteArticle}
            >
              نقل إلى السلة
            </Button>
          </div>
        }
      >
        <p className="text-[length:var(--text-meta)] text-ink-secondary">
          المادة المحددة للحذف:{" "}
          <strong className="text-ink-primary">{draft.title || "مسودة بلا عنوان"}</strong>
        </p>
      </Modal>
    </div>
  );
}
