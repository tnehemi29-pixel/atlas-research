/**
 * The expand/collapse + print-friendly wrapper every report section uses —
 * a native <details> element so it needs no client-side state, prints fully
 * expanded regardless of on-screen collapsed state (see globals.css's
 * `@media print` rule forcing `[open]`), and stays keyboard/screen-reader
 * accessible for free.
 */
export function ReportSection({
  id,
  title,
  defaultOpen = true,
  children,
}: {
  id?: string;
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details
      id={id}
      open={defaultOpen}
      className="border-ink/10 bg-paper break-inside-avoid rounded-xl border p-5 print:border-0 print:p-0"
    >
      <summary className="text-ink cursor-pointer select-none font-serif text-xl font-semibold print:cursor-default [&::-webkit-details-marker]:hidden">
        {title}
      </summary>
      <div className="mt-3 space-y-3">{children}</div>
    </details>
  );
}
