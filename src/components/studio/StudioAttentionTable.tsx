"use client";

import Link from "next/link";
import {
  Badge,
  type EditorialArticleStatus,
  type EditorialArticleType,
} from "@/components/ui/Badge";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";

export interface AttentionArticleRow {
  id: string;
  title: string;
  type: EditorialArticleType;
  status: EditorialArticleStatus;
  updated_at: string;
  scheduled_at: string | null;
  is_demo?: boolean;
}

function formatStudioDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

const COLUMNS: DataTableColumn<AttentionArticleRow>[] = [
  {
    key: "title",
    header: "عنوان المادة",
    cell: (row) => (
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
    ),
  },
  {
    key: "type",
    header: "النوع",
    cell: (row) => <Badge variant="contentType" articleType={row.type} />,
  },
  {
    key: "status",
    header: "الحالة",
    cell: (row) => <Badge variant="status" status={row.status} />,
  },
  {
    key: "updated_at",
    header: "آخر تحديث",
    numeric: true,
    cell: (row) => (
      <span className="text-ink-secondary">{formatStudioDate(row.updated_at)}</span>
    ),
  },
];

export function StudioAttentionTable({
  rows,
  emptyTitle = "لا مواد تحتاج انتباهاً الآن",
  emptyDescription = "عند إرسال مسودة للمراجعة أو طلب تعديل أو جدولة مادة ستظهر هنا مباشرة.",
}: {
  rows: AttentionArticleRow[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  return (
    <DataTable
      caption="المواد التي تحتاج إلى متابعة تحريرية"
      columns={COLUMNS}
      rows={rows}
      getRowId={(row) => row.id}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
    />
  );
}
