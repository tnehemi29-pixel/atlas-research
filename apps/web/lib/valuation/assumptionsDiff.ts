/**
 * Lists every leaf value that differs between two assumption objects, as
 * dotted paths ("wacc.beta", "revenue.userGrowthRates.2"). Used to show what
 * changed between two saved model versions.
 */
export interface AssumptionChange {
  path: string;
  before: unknown;
  after: unknown;
}

export function diffAssumptions(before: unknown, after: unknown): AssumptionChange[] {
  const changes: AssumptionChange[] = [];
  walk(before, after, '', changes);
  return changes;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

function walk(a: unknown, b: unknown, path: string, out: AssumptionChange[]): void {
  // A section that exists on only one side (e.g. a setting added after an
  // older version was saved) is compared field by field against nothing, so
  // the change reads "equityBridge.subtractOperatingLeases: — -> true".
  if ((isObject(a) && b == null) || (a == null && isObject(b))) {
    walk(isObject(a) ? a : {}, isObject(b) ? b : {}, path, out);
    return;
  }
  if (isObject(a) && isObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of [...keys].sort((x, y) => x.localeCompare(y, 'en', { numeric: true }))) {
      walk(a[key], b[key], path ? `${path}.${key}` : key, out);
    }
    return;
  }
  if (!Object.is(a, b) && !(a == null && b == null)) out.push({ path, before: a, after: b });
}
