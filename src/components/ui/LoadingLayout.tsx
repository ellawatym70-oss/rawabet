/** Reserve space while a section is loading. Only the status is announced. */
export function LoadingLayout({ label, media = false }: { label: string; media?: boolean }) {
  return (
    <div role="status" data-loading-layout className="w-full space-y-[var(--space-4)]">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-[var(--space-3)]">
        <div className="h-[var(--space-6)] w-2/3 rounded-[var(--radius-control)] bg-surface-subtle" />
        <div className="h-[var(--space-3)] w-full rounded-[var(--radius-control)] bg-surface-subtle" />
        <div className="h-[var(--space-3)] w-4/5 rounded-[var(--radius-control)] bg-surface-subtle" />
        {media && <div className="aspect-[16/10] rounded-[var(--radius-media)] bg-surface-subtle" />}
      </div>
    </div>
  );
}
