"use client";

import { useState } from "react";
import { ExternalLink, Table2 } from "lucide-react";

export interface ChartDataRow {
  label: string;
  value: number;
}

export interface EditorialChartViewProps {
  title: string;
  chartType: "bar" | "line";
  unit: string;
  sourceName: string;
  sourceUrl?: string;
  rows: ChartDataRow[];
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat("ar-EG-u-nu-latn", {
    maximumFractionDigits: 2,
  }).format(n);
}

/**
 * Pure semantic SVG chart (bar or line) with built-in accessible data table toggle.
 * Uses design tokens exclusively — zero heavy charting library overhead.
 */
export function EditorialChartView({
  title,
  chartType,
  unit,
  sourceName,
  sourceUrl,
  rows,
}: EditorialChartViewProps) {
  const [showTable, setShowTable] = useState(false);

  const safeRows = rows.filter(
    (r) => typeof r.label === "string" && Number.isFinite(r.value)
  );
  const maxVal = Math.max(
    1,
    ...safeRows.map((r) => Math.abs(r.value))
  );

  // SVG coordinate constants
  const width = 560;
  const height = 220;
  const padStart = 44;
  const padEnd = 24;
  const padTop = 20;
  const padBottom = 42;
  const plotW = width - padStart - padEnd;
  const plotH = height - padTop - padBottom;

  return (
    <figure className="rounded-[var(--radius-callout)] border border-border-hairline bg-surface-subtle p-4 md:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <figcaption className="text-[length:var(--text-ui)] font-semibold text-ink-primary">
            {title || "رسم بياني توضيحي"}
          </figcaption>
          {unit ? (
            <p className="text-[length:var(--text-caption)] text-ink-secondary">
              الوحدة: {unit}
            </p>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          aria-pressed={showTable}
          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-[var(--radius-control)] border border-border-control bg-surface-elevated px-2.5 text-[length:var(--text-caption)] font-medium text-ink-secondary transition-colors duration-[var(--motion-fast)] hover:text-ink-primary"
        >
          <Table2 size={13} strokeWidth={1.5} aria-hidden="true" />
          <span>{showTable ? "عرض الرسم البياني" : "جدول البيانات"}</span>
        </button>
      </div>

      {safeRows.length === 0 ? (
        <p className="py-6 text-center text-[length:var(--text-caption)] text-ink-muted">
          لا توجد صفوف بيانات صالحة للعرض.
        </p>
      ) : showTable ? (
        <div className="overflow-x-auto rounded-[var(--radius-control)] border border-border-hairline bg-surface-elevated">
          <table className="w-full border-collapse text-start text-[length:var(--text-caption)]">
            <thead>
              <tr className="border-b border-border-hairline bg-surface-subtle text-ink-secondary">
                <th scope="col" className="px-3 py-2 text-start font-semibold">
                  الفئة / البيان
                </th>
                <th scope="col" className="px-3 py-2 text-start font-semibold">
                  القيمة {unit ? `(${unit})` : ""}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {safeRows.map((row, idx) => (
                <tr key={`${row.label}-${idx}`}>
                  <td className="px-3 py-2 text-ink-primary">{row.label}</td>
                  <td className="px-3 py-2 font-medium text-ink-primary [font-variant-numeric:tabular-nums]">
                    {formatNumber(row.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={title || "رسم بياني"}
            className="h-auto w-full min-w-[320px]"
          >
            {/* Horizontal grid lines */}
            {[0, 0.5, 1].map((ratio) => {
              const y = padTop + plotH * (1 - ratio);
              const valLabel = formatNumber(Math.round(maxVal * ratio));
              return (
                <g key={ratio}>
                  <line
                    x1={padStart}
                    y1={y}
                    x2={width - padEnd}
                    y2={y}
                    stroke="var(--border-hairline)"
                    strokeWidth="1"
                  />
                  <text
                    x={padStart - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="var(--ink-muted)"
                  >
                    {valLabel}
                  </text>
                </g>
              );
            })}

            {chartType === "bar" ? (
              safeRows.map((row, idx) => {
                const count = safeRows.length;
                const slotW = plotW / count;
                const barW = Math.min(44, Math.max(14, slotW * 0.55));
                const x = padStart + idx * slotW + (slotW - barW) / 2;
                const barH = Math.max(2, (Math.max(0, row.value) / maxVal) * plotH);
                const y = padTop + plotH - barH;
                const cx = x + barW / 2;
                return (
                  <g key={`${row.label}-${idx}`}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx="3"
                      fill="var(--accent-primary)"
                    />
                    <text
                      x={cx}
                      y={Math.max(12, y - 5)}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill="var(--ink-primary)"
                    >
                      {formatNumber(row.value)}
                    </text>
                    <text
                      x={cx}
                      y={height - 14}
                      textAnchor="middle"
                      fontSize="11"
                      fill="var(--ink-secondary)"
                    >
                      {row.label.length > 14
                        ? `${row.label.slice(0, 13)}…`
                        : row.label}
                    </text>
                  </g>
                );
              })
            ) : (
              <>
                <polyline
                  fill="none"
                  stroke="var(--accent-calm)"
                  strokeWidth="2.5"
                  points={safeRows
                    .map((row, idx) => {
                      const x =
                        safeRows.length === 1
                          ? padStart + plotW / 2
                          : padStart + (idx / (safeRows.length - 1)) * plotW;
                      const y =
                        padTop +
                        plotH -
                        (Math.max(0, row.value) / maxVal) * plotH;
                      return `${x},${y}`;
                    })
                    .join(" ")}
                />
                {safeRows.map((row, idx) => {
                  const x =
                    safeRows.length === 1
                      ? padStart + plotW / 2
                      : padStart + (idx / (safeRows.length - 1)) * plotW;
                  const y =
                    padTop +
                    plotH -
                    (Math.max(0, row.value) / maxVal) * plotH;
                  return (
                    <g key={`${row.label}-${idx}`}>
                      <circle
                        cx={x}
                        cy={y}
                        r="4.5"
                        fill="var(--accent-primary)"
                        stroke="var(--surface-elevated)"
                        strokeWidth="1.5"
                      />
                      <text
                        x={x}
                        y={Math.max(12, y - 9)}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="600"
                        fill="var(--ink-primary)"
                      >
                        {formatNumber(row.value)}
                      </text>
                      <text
                        x={x}
                        y={height - 14}
                        textAnchor="middle"
                        fontSize="11"
                        fill="var(--ink-secondary)"
                      >
                        {row.label.length > 14
                          ? `${row.label.slice(0, 13)}…`
                          : row.label}
                      </text>
                    </g>
                  );
                })}
              </>
            )}
          </svg>
        </div>
      )}

      {sourceName ? (
        <p className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border-hairline pt-2.5 text-[length:var(--text-caption)] text-ink-secondary">
          <span>المصدر:</span>
          {sourceUrl ? (
            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-1 text-accent-primary underline underline-offset-4"
            >
              <span>{sourceName}</span>
              <ExternalLink size={12} strokeWidth={1.5} aria-hidden="true" />
            </a>
          ) : (
            <span className="font-medium text-ink-primary">{sourceName}</span>
          )}
        </p>
      ) : null}
    </figure>
  );
}
