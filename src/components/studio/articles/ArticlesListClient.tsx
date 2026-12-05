"use client";

import { useRefreshBrowserData } from "@/components/ui/BrowserData";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, Plus, Search, Trash2 } from "lucide-react";
import {
  bulkArticlesAction,
  deleteArticleAction,
} from "@/app/studio/articles/actions";
import {
  ARTICLE_STATUS_META,
  ARTICLE_TYPE_META,
  Badge,
  type EditorialArticleStatus,
  type EditorialArticleType,
} from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  DataTable,
  type DataTableColumn,
  type SortDirection,
} from "@/components/ui/DataTable";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import type { TaxonomyAngle } from "@/lib/editorial/types";

export interface ArticleListRow {
  id: string;
  title: string;
  slug: string;
  type: EditorialArticleType;
  status: EditorialArticleStatus;
  updated_at: string;
  published_at: string | null;
  scheduled_at: string | null;
  reading_time_min: number;
  created_by: string;
  creatorName: string;
  angleNames: string[];
  is_demo: boolean;
  canDelete: boolean;
}

export interface ArticlesListClientProps {
  rows: ArticleListRow[];
  angles: TaxonomyAngle[];
  canBulkArchive: boolean;
  hasDemoArticles: boolean;
  canCreate: boolean;
  canAccessTrash: boolean;
  initialFilters: {
    q: string;
    status: string;
    type: string;
    angle: string;
    demoOnly: boolean;
  };
}

function formatStudioDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function ArticlesListClient({
  rows,
  angles,
  canCreate,
  canAccessTrash,
  canBulkArchive,
  hasDemoArticles,
  initialFilters,
}: ArticlesListClientProps) {
  const refresh = useRefreshBrowserData();
  const router = useRouter();
  const { pushToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [q, setQ] = useState(initialFilters.q);
  const [status, setStatus] = useState(initialFilters.status);
  const [type, setType] = useState(initialFilters.type);
  const [angle, setAngle] = useState(initialFilters.angle);
  const [demoOnly, setDemoOnly] = useState(initialFilters.demoOnly);
  const [sortKey, setSortKey] = useState<string>("updated_at");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<ArticleListRow | null>(null);
  const [deletingSingle, setDeletingSingle] = useState(false);
  const [bulkConfirmOp, setBulkConfirmOp] = useState<"archive" | "delete" | null>(
    null
  );
  const [runningBulk, setRunningBulk] = useState(false);

  const activeSelectedIds = useMemo(() => {
    const existingSet = new Set(rows.map((r) => r.id));
    return selectedIds.filter((id) => existingSet.has(id));
  }, [rows, selectedIds]);

  function applyUrlFilters(next: {
    q?: string;
    status?: string;
    type?: string;
    angle?: string;
    demoOnly?: boolean;
  }) {
    const params = new URLSearchParams();
    const resolvedQ = (next.q ?? q).trim();
    const resolvedStatus = next.status ?? status;
    const resolvedType = next.type ?? type;
    const resolvedAngle = next.angle ?? angle;
    const resolvedDemo = next.demoOnly ?? demoOnly;

    if (resolvedQ) params.set("q", resolvedQ);
    if (resolvedStatus) params.set("status", resolvedStatus);
    if (resolvedType) params.set("type", resolvedType);
    if (resolvedAngle) params.set("angle", resolvedAngle);
    if (resolvedDemo) params.set("demo", "1");

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/studio/articles?${qs}` : "/studio/articles");
    });
  }

  function handleSortChange(key: string) {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDirection("desc");
      return;
    }
    setSortDirection((prev) => (prev === "desc" ? "asc" : "desc"));
  }

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    if (!sortDirection) return copy;

    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "title") {
        cmp = a.title.localeCompare(b.title, "ar");
      } else if (sortKey === "status") {
        cmp = a.status.localeCompare(b.status);
      } else if (sortKey === "type") {
        cmp = a.type.localeCompare(b.type);
      } else {
        cmp =
          new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime();
      }
      return sortDirection === "asc" ? cmp : -cmp;
    });

    return copy;
  }, [rows, sortKey, sortDirection]);

  const columns: DataTableColumn<ArticleListRow>[] = [
    {
      key: "title",
      header: "عنوان المادة",
      sortable: true,
      cell: (row) => (
        <div className="min-w-[200px] space-y-0.5 py-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/studio/articles/${row.id}`}
              className="font-medium text-ink-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
            >
              <bdi>{row.title}</bdi>
            </Link>
            {row.is_demo ? (
              <span className="inline-flex items-center rounded-[var(--radius-pill)] border border-border-hairline bg-surface-subtle px-2 py-0.5 text-[length:var(--text-caption)] text-ink-secondary">
                تجريبي
              </span>
            ) : null}
          </div>
          <p className="text-[length:var(--text-caption)] text-ink-muted">
            <bdi>{row.creatorName}</bdi>
            {row.angleNames.length > 0 ? ` · ${row.angleNames.join("، ")}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "type",
      header: "القسم",
      sortable: true,
      cell: (row) => <Badge variant="contentType" articleType={row.type} />,
    },
    {
      key: "status",
      header: "الحالة",
      sortable: true,
      cell: (row) => <Badge variant="status" status={row.status} />,
    },
    {
      key: "updated_at",
      header: "آخر تعديل",
      sortable: true,
      numeric: true,
      cell: (row) => (
        <span className="text-ink-secondary">
          {formatStudioDate(row.updated_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "إجراءات",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Link
            href={`/studio/articles/${row.id}`}
            className="inline-flex min-h-[32px] items-center rounded-[var(--radius-control)] border border-border-control bg-surface-elevated px-2.5 text-[length:var(--text-caption)] font-medium text-ink-primary transition-colors duration-[var(--motion-fast)] hover:border-accent-primary hover:text-accent-primary"
          >
            تحرير
          </Link>
          {row.canDelete ? (
            <button
              type="button"
              onClick={() => setDeleteTarget(row)}
              aria-label={`حذف مادة ${row.title}`}
              className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-[var(--radius-control)] border border-border-control bg-surface-elevated text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:border-status-danger hover:text-status-danger"
            >
              <Trash2 size={14} strokeWidth={1.6} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ),
    },
  ];

  const selectableEnabled = canBulkArchive || rows.some((r) => r.canDelete);
  const selectedRows = sortedRows.filter((r) =>
    activeSelectedIds.includes(r.id)
  );
  const canDeleteAllSelected =
    selectedRows.length > 0 && selectedRows.every((r) => r.canDelete);

  function toggleRow(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleAll() {
    if (
      sortedRows.length > 0 &&
      sortedRows.every((r) => activeSelectedIds.includes(r.id))
    ) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds(sortedRows.map((r) => r.id));
  }

  async function handleConfirmSingleDelete() {
    if (!deleteTarget) return;
    setDeletingSingle(true);
    try {
      const res = await deleteArticleAction(deleteTarget.id);
      if (!res.ok) {
        pushToast({
          message: res.error ?? "تعذّر حذف المادة.",
          tone: "danger",
        });
        return;
      }
      setDeleteTarget(null);
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      pushToast({ message: "نُقلت المادة إلى سلة المهملات.", tone: "calm" });
      refresh();
    } finally {
      setDeletingSingle(false);
    }
  }

  async function handleConfirmBulk() {
    if (!bulkConfirmOp || activeSelectedIds.length === 0) return;
    setRunningBulk(true);
    try {
      const res = await bulkArticlesAction({
        articleIds: activeSelectedIds,
        operation: bulkConfirmOp,
      });
      if (!res.ok) {
        pushToast({
          message: res.error ?? "تعذّر تنفيذ الإجراء الجماعي.",
          tone: "danger",
        });
        return;
      }
      setBulkConfirmOp(null);
      setSelectedIds([]);
      pushToast({
        message:
          bulkConfirmOp === "archive"
            ? `تمت أرشفة ${res.processedCount ?? 0} مواد.`
            : `نُقلت المواد المحددة إلى سلة المهملات (${res.processedCount ?? 0}).`,
        tone: "calm",
      });
      refresh();
    } finally {
      setRunningBulk(false);
    }
  }

  const hasActiveFilters = Boolean(
    initialFilters.q ||
      initialFilters.status ||
      initialFilters.type ||
      initialFilters.angle ||
      initialFilters.demoOnly
  );

  return (
    <div className="space-y-6">
      {/* Header Row with single primary CTA */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[length:var(--text-h2)] font-semibold leading-[var(--leading-h2)] text-ink-primary">
            المواد التحريرية
          </h1>
          <p className="text-[length:var(--text-meta)] text-ink-secondary">
            استعراض المسودات والمواد المراجعة والمنشورة حسب القسم والموضوع والحالة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[var(--space-2)]">
        {canAccessTrash ? (
          <Link
            href="/studio/articles/trash"
            className="inline-flex min-h-[var(--control-height-public)] items-center gap-[var(--space-2)] rounded-[var(--radius-control)] border border-border-control px-[var(--space-3)] text-[length:var(--text-meta)] font-medium text-ink-primary hover:bg-surface-subtle"
          >
            <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
            سلة المهملات
          </Link>
        ) : null}
        {canCreate ? (
          <Link
            href="/studio/articles/new"
            className="inline-flex min-h-[44px] lg:min-h-[var(--control-height-studio)] items-center gap-2 rounded-[var(--radius-control)] bg-accent-primary px-4 text-[length:var(--text-meta)] font-medium text-ink-on-accent transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:bg-accent-primary-hover"
          >
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>مادة جديدة</span>
          </Link>
        ) : null}
        </div>
      </div>

      {/* Filters Toolbar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          applyUrlFilters({ q });
        }}
        className="grid grid-cols-1 gap-3 rounded-[var(--radius-container)] border border-border-hairline bg-surface-subtle p-4 md:grid-cols-12"
      >
        <div className="relative md:col-span-5">
          <Search
            size={16}
            strokeWidth={1.5}
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <Input
            density="studio"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="بحث في العناوين أو الرابط"
            aria-label="بحث في المواد"
            className="ps-9"
          />
        </div>

        <div className="md:col-span-2">
          <Select
            density="studio"
            aria-label="تصفية حسب الحالة"
            value={status}
            onChange={(e) => {
              const val = e.target.value;
              setStatus(val);
              applyUrlFilters({ status: val });
            }}
          >
            <option value="">كل الحالات</option>
            {(
              Object.keys(ARTICLE_STATUS_META) as EditorialArticleStatus[]
            ).map((key) => (
              <option key={key} value={key}>
                {ARTICLE_STATUS_META[key].label}
              </option>
            ))}
          </Select>
        </div>

        <div className="md:col-span-2">
          <Select
            density="studio"
            aria-label="تصفية حسب القسم"
            value={type}
            onChange={(e) => {
              const val = e.target.value;
              setType(val);
              applyUrlFilters({ type: val });
            }}
          >
            <option value="">كل الأقسام</option>
            {(Object.keys(ARTICLE_TYPE_META) as EditorialArticleType[]).map(
              (key) => (
                <option key={key} value={key}>
                  {ARTICLE_TYPE_META[key].label}
                </option>
              )
            )}
          </Select>
        </div>

        <div className="md:col-span-2">
          <Select
            density="studio"
            aria-label="تصفية حسب الموضوع"
            value={angle}
            onChange={(e) => {
              const val = e.target.value;
              setAngle(val);
              applyUrlFilters({ angle: val });
            }}
          >
            <option value="">كل الموضوعات</option>
            {angles.map((ang) => (
              <option key={ang.id} value={ang.slug}>
                {ang.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 md:col-span-1">
          <Button
            type="submit"
            variant="secondary"
            size="studio"
            loading={isPending}
            className="w-full"
          >
            تصفية
          </Button>
        </div>

        {hasDemoArticles || demoOnly ? (
          <div className="flex items-center justify-between border-t border-border-hairline pt-2.5 md:col-span-12">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[length:var(--text-caption)] text-ink-secondary">
              <input
                type="checkbox"
                checked={demoOnly}
                onChange={(e) => {
                  const nextDemo = e.target.checked;
                  setDemoOnly(nextDemo);
                  applyUrlFilters({ demoOnly: nextDemo });
                }}
                className="h-4 w-4 rounded-[var(--radius-media)] border-border-control accent-accent-primary"
              />
              <span>إظهار المواد التجريبية فقط</span>
            </label>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setStatus("");
                  setType("");
                  setAngle("");
                  setDemoOnly(false);
                  startTransition(() => router.push("/studio/articles"));
                }}
                className="text-[length:var(--text-caption)] font-medium text-accent-primary hover:text-accent-primary-hover"
              >
                مسح جميع المرشحات
              </button>
            ) : null}
          </div>
        ) : null}
      </form>

      {/* Bulk Action Bar */}
      {activeSelectedIds.length > 0 ? (
        <div
          role="region"
          aria-label="إجراءات المواد المحددة"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-container)] border border-accent-primary/30 bg-surface-elevated px-4 py-3"
        >
          <div className="space-y-0.5">
            <p className="text-[length:var(--text-meta)] font-semibold text-ink-primary">
              تم تحديد{" "}
              <span className="[font-variant-numeric:tabular-nums]">
                {activeSelectedIds.length}
              </span>{" "}
              مادة
            </p>
            {!canDeleteAllSelected ? (
              <p className="text-[length:var(--text-caption)] text-ink-secondary">
                بعض المواد المحددة غير قابلة للحذف المباشر بصلاحياتك الحالية.
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canBulkArchive ? (
              <Button
                type="button"
                variant="secondary"
                size="studio"
                onClick={() => setBulkConfirmOp("archive")}
                icon={<Archive size={14} strokeWidth={1.6} aria-hidden="true" />}
              >
                أرشفة المحدد
              </Button>
            ) : null}
            {canDeleteAllSelected ? (
              <Button
                type="button"
                variant="primary"
                size="studio"
                onClick={() => setBulkConfirmOp("delete")}
                icon={<Trash2 size={14} strokeWidth={1.6} aria-hidden="true" />}
              >
                حذف المحدد
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="studio"
              onClick={() => setSelectedIds([])}
            >
              إلغاء التحديد
            </Button>
          </div>
        </div>
      ) : null}

      {/* Articles Table */}
      <DataTable
        caption="جدول المواد التحريرية"
        columns={columns}
        rows={sortedRows}
        getRowId={(row) => row.id}
        sortKey={sortKey}
        sortDirection={sortDirection}
        onSortChange={handleSortChange}
        selectable={selectableEnabled}
        selectedIds={activeSelectedIds}
        onToggleRow={toggleRow}
        onToggleAll={toggleAll}
        emptyTitle={
          hasActiveFilters
            ? "لا توجد مواد مطابقة للتصفية"
            : "لا مسودات أو مواد بعد"
        }
        emptyDescription={
          hasActiveFilters
            ? "جرّب إزالة بعض المرشحات أو البحث بكلمات أخرى."
            : "ابدأ بكتابة أول مسودة لتظهر هنا مع حالتها وآخر تعديل."
        }
        emptyActionLabel={
          hasActiveFilters
            ? "مسح التصفية"
            : canCreate
              ? "مادة جديدة"
              : undefined
        }
        onEmptyAction={
          hasActiveFilters
            ? () => {
                setQ("");
                setStatus("");
                setType("");
                setAngle("");
                setDemoOnly(false);
                startTransition(() => router.push("/studio/articles"));
              }
            : canCreate
              ? () => router.push("/studio/articles/new")
              : undefined
        }
      />

      {/* Single Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="نقل المادة إلى سلة المهملات"
        description="تختفي المادة من الموقع فورًا، ويمكن استعادتها كمسودة خلال 30 يومًا."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="studio"
              onClick={() => setDeleteTarget(null)}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="primary"
              size="studio"
              loading={deletingSingle}
              onClick={handleConfirmSingleDelete}
            >
              نقل إلى السلة
            </Button>
          </div>
        }
      >
        <p className="text-[length:var(--text-meta)] text-ink-primary">
          المادة المختارة{" "}
          <strong>
            «<bdi>{deleteTarget?.title ?? ""}</bdi>»
          </strong>
        </p>
      </Modal>

      {/* Bulk Operation Confirmation Modal */}
      <Modal
        open={Boolean(bulkConfirmOp)}
        onOpenChange={(open) => {
          if (!open) setBulkConfirmOp(null);
        }}
        title={
          bulkConfirmOp === "archive"
            ? "تأكيد الأرشفة الجماعية"
            : "نقل المواد إلى سلة المهملات"
        }
        description={
          bulkConfirmOp === "archive"
            ? "ستُحوّل جميع المواد المحددة إلى حالة «مؤرشف» وتُزال من العرض العام."
            : "تختفي المواد المحددة من الموقع فورًا، ويمكن استعادتها كمسودات خلال 30 يومًا."
        }
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="studio"
              onClick={() => setBulkConfirmOp(null)}
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="primary"
              size="studio"
              loading={runningBulk}
              onClick={handleConfirmBulk}
            >
              {bulkConfirmOp === "archive" ? "أرشفة المحدد" : "نقل المحدد إلى السلة"}
            </Button>
          </div>
        }
      >
        <p className="text-[length:var(--text-meta)] text-ink-primary">
          عدد المواد المشمولة بالإجراء:{" "}
          <strong className="[font-variant-numeric:tabular-nums]">
            {activeSelectedIds.length}
          </strong>
        </p>
      </Modal>
    </div>
  );
}
