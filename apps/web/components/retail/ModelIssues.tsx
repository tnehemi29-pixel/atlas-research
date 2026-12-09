import type { ValidationIssue } from '@/lib/shared/tagged';

/** Plain list of why a valuation could not be produced, or caveats about it. */
export function ModelIssues({ issues, title }: { issues: ValidationIssue[]; title?: string }) {
  if (issues.length === 0) return null;
  const unique = Array.from(new Map(issues.map((i) => [i.message, i])).values());
  return (
    <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
      {title && <p className="font-medium">{title}</p>}
      <ul className="mt-1 list-disc space-y-1 pl-5 text-xs leading-relaxed">
        {unique.map((i) => (
          <li key={i.message}>{i.message}</li>
        ))}
      </ul>
    </div>
  );
}
