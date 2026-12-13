import { AiRequestError } from '../aiErrors';

/** Parse a model's JSON reply. Tolerates a ```json fence (some models add
 * one even in JSON mode) but nothing else: anything that isn't a single JSON
 * object is a malformed response, never a partial result. */
export function parseJsonObject(text: string | null | undefined): unknown {
  const trimmed = (text ?? '').trim();
  if (!trimmed) throw new AiRequestError('The model did not return a structured response.');
  const unfenced = trimmed.replace(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i, '$1').trim();
  let data: unknown;
  try {
    data = JSON.parse(unfenced);
  } catch (sourceError) {
    throw new AiRequestError('The model returned malformed JSON.', sourceError);
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new AiRequestError('The model returned JSON that is not an object.');
  }
  return data;
}

/** OpenAI-style strict mode (used by Groq) needs every property of every
 * object listed in `required`. Schemas with optional properties run in
 * best-effort mode instead; zod validation catches anything off-shape. */
export function isStrictCompatible(node: unknown): boolean {
  if (Array.isArray(node)) return node.every(isStrictCompatible);
  if (node === null || typeof node !== 'object') return true;
  const obj = node as Record<string, unknown>;
  if (obj.type === 'object' && obj.properties && typeof obj.properties === 'object') {
    const keys = Object.keys(obj.properties as object);
    const required = Array.isArray(obj.required) ? (obj.required as string[]) : [];
    if (!keys.every((k) => required.includes(k))) return false;
  }
  return Object.values(obj).every(isStrictCompatible);
}
