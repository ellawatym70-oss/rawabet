"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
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
import { Select } from "@/components/ui/Select";
import type { TaxonomyAxis } from "@/lib/editorial/types";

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
  axesNames: string[];
}

export interface ArticlesListClientProps {
  rows: ArticleListRow[];
  axes: TaxonomyAxis[];
  canCreate: boolean;
  initialFilters: {
    q: string;
    status: string;
    type: string;
    axis: string;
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
  axes,
  canCreate,
  initialFilters,
}: ArticlesListClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [q, setQ] = useState(initialFilters.q);
  const [status, setStatus] = useState(initialFilters.status);
  const [type, setType] = useState(initialFilters.type);
  const [axis, setAxis] = useState(initialFilters.axis);
  const [sortKey, setSortKey] = useState<string>("updated_at");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  function applyUrlFilters(next: {
    q?: string;
    status?: string;
    type?: string;
    axis?: string;
  }) {
    const params = new URLSearchParams();
    const resolvedQ = (next.q ?? q).trim();
    const resolvedStatus = next.status ?? status;
    const resolvedType = next.type ?? type;
    const resolvedAxis = next.axis ?? axis;

    if (resolvedQ) params.set("q", resolvedQ);
    if (resolvedStatus) params.set("status", resolvedStatus);
    if (resolvedType) params.set("type", resolvedType);
    if (resolvedAxis) params.set("axis", resolvedAxis);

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
          <Link
            href={`/studio/articles/${row.id}`}
            className="font-medium text-ink-primary transition-colors duration-[var(--motion-fast)] hover:text-accent-primary"
          >
            <bdi>{row.title}</bdi>
          </Link>
          <p className="text-[length:var(--text-caption)] text-ink-muted">
            <bdi>{row.creatorName}</bdi>
            {row.axesNames.length > 0 ? ` · ${row.axesNames.join("، ")}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "type",
      header: "النوع",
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
  ];

  const hasActiveFilters = Boolean(
    initialFilters.q ||
      initialFilters.status ||
      initialFilters.type ||
      initialFilters.axis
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
            استعراض المسودات والمواد المراجعة والمنشورة حسب المحور والنوع والحالة.
          </p>
        </div>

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
            aria-label="تصفية حسب النوع"
            value={type}
            onChange={(e) => {
              const val = e.target.value;
              setType(val);
              applyUrlFilters({ type: val });
            }}
          >
            <option value="">كل الأنواع</option>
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
            aria-label="تصفية حسب المحور"
            value={axis}
            onChange={(e) => {
              const val = e.target.value;
              setAxis(val);
              applyUrlFilters({ axis: val });
            }}
          >
            <option value="">كل المحاور</option>
            {axes.map((ax) => (
              <option key={ax.id} value={ax.slug}>
                {ax.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex items-center justify-end gap-2 md:col-span-1">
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
      </form>

      {/* Articles Table */}
      <DataTable
        caption="جدول المواد التحريرية"
        columns={columns}
        rows={sortedRows}
        getRowId={(row) => row.id}
        sortKey={sortKey}
        sortDirection={sortDirection}
        onSortChange={handleSortChange}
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
                setAxis("");
                startTransition(() => router.push("/studio/articles"));
              }
            : canCreate
              ? () => router.push("/studio/articles/new")
              : undefined
        }
      />
    </div>
  );
}
