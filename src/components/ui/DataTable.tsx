"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { StateNotice } from "./StateNotice";

export type SortDirection = "asc" | "desc" | null;

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  /** Enables tabular-nums alignment for Western digits and dates in Operate tables. */
  numeric?: boolean;
  cell: (row: T) => ReactNode;
  className?: string;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowId: (row: T) => string;
  caption?: string;
  sortKey?: string;
  sortDirection?: SortDirection;
  onSortChange?: (key: string) => void;
  selectable?: boolean;
  selectedIds?: string[];
  onToggleRow?: (id: string) => void;
  onToggleAll?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  className?: string;
}

/**
 * Operate Mode editorial table: 48px rows, sticky header, tabular-nums,
 * RTL text-start alignment, sortable headers, selection checkboxes, and empty state.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowId,
  caption,
  sortKey,
  sortDirection = null,
  onSortChange,
  selectable = false,
  selectedIds = [],
  onToggleRow,
  onToggleAll,
  emptyTitle = "لا مسودات بعد",
  emptyDescription = "ابدأ بإنشاء مادة جديدة لتظهر هنا في جدول التحرير.",
  emptyActionLabel,
  onEmptyAction,
  className,
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return (
      <StateNotice
        variant="empty"
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
        className={className}
      />
    );
  }

  const allSelected =
    selectable && rows.length > 0 && rows.every((r) => selectedIds.includes(getRowId(r)));

  return (
    <div
      className={cn(
        "overflow-x-auto rounded-[var(--radius-container)] border border-border-hairline bg-surface-elevated",
        className
      )}
    >
      <table className="w-full border-collapse text-start text-[length:var(--text-ui-studio)] leading-[var(--leading-meta)]">
        {caption ? <caption className="sr-only">{caption}</caption> : null}

        <thead className="sticky top-0 z-10 border-b border-border-hairline bg-surface-subtle text-[length:var(--text-meta)] font-semibold text-ink-secondary">
          <tr className="h-12">
            {selectable ? (
              <th scope="col" className="w-12 px-4 text-start">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={() => onToggleAll?.()}
                  aria-label="تحديد جميع الصفوف"
                  className="h-4 w-4 cursor-pointer rounded-[var(--radius-media)] border-border-control accent-accent-primary"
                />
              </th>
            ) : null}

            {columns.map((column) => {
              const isSorted = sortKey === column.key && sortDirection !== null;
              const ariaSort = column.sortable
                ? isSorted
                  ? sortDirection === "asc"
                    ? "ascending"
                    : "descending"
                  : "none"
                : undefined;

              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={ariaSort}
                  className={cn("px-4 text-start whitespace-nowrap", column.className)}
                >
                  {column.sortable && onSortChange ? (
                    <button
                      type="button"
                      onClick={() => onSortChange(column.key)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-control)] px-0 text-start font-semibold text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-ink-primary"
                    >
                      <span>{column.header}</span>
                      {isSorted && sortDirection === "asc" ? (
                        <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
                      ) : isSorted && sortDirection === "desc" ? (
                        <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <ArrowUpDown size={14} strokeWidth={1.5} aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    <span>{column.header}</span>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>

        <tbody className="divide-y divide-border-hairline">
          {rows.map((row) => {
            const rowId = getRowId(row);
            const isSelected = selectable && selectedIds.includes(rowId);

            return (
              <tr
                key={rowId}
                data-selected={isSelected ? "true" : undefined}
                className={cn(
                  "h-12 transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)]",
                  isSelected
                    ? "bg-surface-subtle"
                    : "hover:bg-surface-subtle"
                )}
              >
                {selectable ? (
                  <td className="w-12 px-4 text-start">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggleRow?.(rowId)}
                      aria-label={`تحديد الصف ${rowId}`}
                      className="h-4 w-4 cursor-pointer rounded-[var(--radius-media)] border-border-control accent-accent-primary"
                    />
                  </td>
                ) : null}

                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      "px-4 py-2 text-start text-ink-primary",
                      column.numeric && "[font-variant-numeric:tabular-nums]",
                      column.className
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
