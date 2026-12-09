'use client';

import { useCallback, useEffect, useState } from 'react';
import type { DcfAssumptions } from '@/lib/valuation/types';
import type { AssumptionChange } from '@/lib/valuation/assumptionsDiff';
import { formatPrice } from '@/lib/utils/format';
import { ApiError } from '@/lib/api/companies';
import {
  compareSavedModelVersions,
  createSavedModel,
  deleteSavedModel,
  getSavedModel,
  getSavedModelVersion,
  listSavedModels,
  saveModelVersion,
  type SavedModelSummary,
  type SavedModelVersionSummary,
} from '@/lib/api/valuationModels';

interface SavedModelsPanelProps {
  ticker: string;
  signedIn: boolean;
  assumptions: DcfAssumptions;
  onLoadAssumptions: (assumptions: DcfAssumptions) => void;
}

function errorText(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

function formatChangeValue(value: unknown): string {
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : value.toFixed(4);
  if (value === undefined) return '—';
  return JSON.stringify(value);
}

/**
 * Save the current assumptions as a named model, add versions to it, load
 * any version back into the workspace, and see what changed between two
 * versions. Saved outputs are recomputed by the server, not taken from here.
 */
export function SavedModelsPanel({
  ticker,
  signedIn,
  assumptions,
  onLoadAssumptions,
}: SavedModelsPanelProps) {
  const [models, setModels] = useState<SavedModelSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [versions, setVersions] = useState<SavedModelVersionSummary[]>([]);
  const [canWrite, setCanWrite] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [diff, setDiff] = useState<{
    from: number;
    to: number;
    assumptionChanges: AssumptionChange[];
  } | null>(null);

  const refreshModels = useCallback(async () => {
    if (!signedIn) return;
    try {
      setModels(await listSavedModels(ticker));
    } catch (e) {
      setError(errorText(e, 'Failed to load saved models.'));
    }
  }, [signedIn, ticker]);

  const refreshSelected = useCallback(async (modelId: string) => {
    try {
      const detail = await getSavedModel(modelId);
      setVersions(detail.versions);
      setCanWrite(detail.canWrite);
      setIsOwner(detail.isOwner);
    } catch (e) {
      setError(errorText(e, 'Failed to load the model.'));
    }
  }, []);

  useEffect(() => {
    void refreshModels();
  }, [refreshModels]);

  useEffect(() => {
    setDiff(null);
    if (selectedId) void refreshSelected(selectedId);
    else setVersions([]);
  }, [selectedId, refreshSelected]);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      setMessage(await action());
    } catch (e) {
      setError(errorText(e, 'Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  if (!signedIn) {
    return (
      <section className="border-ink/10 bg-paper mt-8 rounded-xl border p-5">
        <h2 className="text-ink font-serif text-lg font-semibold">Saved models</h2>
        <p className="text-ink/60 mt-1 text-sm">
          <a href="/login" className="text-accent hover:underline">
            Sign in
          </a>{' '}
          to save this model, keep versions and compare them. Your assumptions are private to you
          unless you share a model with a workspace.
        </p>
      </section>
    );
  }

  const selected = models.find((m) => m.id === selectedId) ?? null;

  return (
    <section className="border-ink/10 bg-paper mt-8 rounded-xl border p-5">
      <h2 className="text-ink font-serif text-lg font-semibold">Saved models</h2>
      <p className="text-ink/50 mt-1 text-xs">
        Each save is a new version; earlier versions never change. Values are recalculated on the
        server from the same financial data when you save.
      </p>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <label className="text-ink/70 block text-xs font-medium" htmlFor="saved-model-select">
            Model
          </label>
          <select
            id="saved-model-select"
            className="border-ink/20 mt-1 w-full rounded-md border bg-white px-2 py-1.5 text-sm"
            value={selectedId ?? ''}
            onChange={(e) => setSelectedId(e.target.value || null)}
          >
            <option value="">New model…</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} (v{m.latestVersion}
                {m.workspaceName ? `, shared with ${m.workspaceName}` : ''})
              </option>
            ))}
          </select>

          {!selected && (
            <>
              <label className="text-ink/70 mt-3 block text-xs font-medium" htmlFor="model-name">
                Name
              </label>
              <input
                id="model-name"
                className="border-ink/20 mt-1 w-full rounded-md border px-2 py-1.5 text-sm"
                value={name}
                maxLength={120}
                onChange={(e) => setName(e.target.value)}
                placeholder="Base case"
              />
            </>
          )}

          <label className="text-ink/70 mt-3 block text-xs font-medium" htmlFor="model-note">
            Note for this version (optional)
          </label>
          <input
            id="model-note"
            className="border-ink/20 mt-1 w-full rounded-md border px-2 py-1.5 text-sm"
            value={note}
            maxLength={2000}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Raised terminal growth after Q3 call"
          />

          <div className="mt-3 flex gap-2">
            {selected ? (
              <button
                type="button"
                disabled={busy || !canWrite}
                className="bg-accent rounded-md px-3 py-1.5 text-sm text-white disabled:opacity-50"
                onClick={() =>
                  run(async () => {
                    const { version } = await saveModelVersion(selected.id, {
                      assumptions,
                      note: note || undefined,
                    });
                    setNote('');
                    await Promise.all([refreshModels(), refreshSelected(selected.id)]);
                    return `Saved version ${version.version}.`;
                  })
                }
              >
                Save as new version
              </button>
            ) : (
              <button
                type="button"
                disabled={busy || !name.trim()}
                className="bg-accent rounded-md px-3 py-1.5 text-sm text-white disabled:opacity-50"
                onClick={() =>
                  run(async () => {
                    const { model } = await createSavedModel(ticker, {
                      name: name.trim(),
                      assumptions,
                      note: note || undefined,
                    });
                    setName('');
                    setNote('');
                    await refreshModels();
                    setSelectedId(model.id);
                    return 'Model saved as version 1.';
                  })
                }
              >
                Save model
              </button>
            )}
            {selected && isOwner && (
              <button
                type="button"
                disabled={busy}
                className="border-ink/20 text-ink/70 rounded-md border px-3 py-1.5 text-sm"
                onClick={() => {
                  if (!window.confirm(`Delete "${selected.name}" and all its versions?`)) return;
                  void run(async () => {
                    await deleteSavedModel(selected.id);
                    setSelectedId(null);
                    await refreshModels();
                    return 'Model deleted.';
                  });
                }}
              >
                Delete
              </button>
            )}
          </div>
          {selected && !canWrite && (
            <p className="text-ink/50 mt-2 text-xs">
              You can view this shared model but your workspace role can&apos;t save versions.
            </p>
          )}
          <div aria-live="polite" className="mt-2 text-xs">
            {message && <p className="text-emerald-700">{message}</p>}
            {error && <p className="text-red-700">{error}</p>}
          </div>
        </div>

        {selected && (
          <div>
            <h3 className="text-ink/70 text-xs font-medium">Versions</h3>
            <ul className="divide-ink/10 mt-1 divide-y text-sm">
              {versions.map((v, i) => {
                const previous = versions[i + 1];
                return (
                  <li key={v.id} className="flex items-center justify-between gap-2 py-1.5">
                    <span>
                      <span className="font-medium">v{v.version}</span>{' '}
                      <span className="text-ink/60">
                        {formatPrice(v.outputsSnapshot.impliedSharePrice)}/share
                      </span>
                      {v.note && <span className="text-ink/50 block text-xs">{v.note}</span>}
                      <span className="text-ink/40 block text-xs">
                        {new Date(v.createdAt).toLocaleString()} · {v.createdByEmail}
                      </span>
                    </span>
                    <span className="flex shrink-0 gap-2 text-xs">
                      <button
                        type="button"
                        className="text-accent hover:underline"
                        disabled={busy}
                        onClick={() =>
                          run(async () => {
                            const full = await getSavedModelVersion(selected.id, v.version);
                            onLoadAssumptions(full.assumptions);
                            return `Loaded version ${v.version} into the workspace.`;
                          })
                        }
                      >
                        Load
                      </button>
                      {previous && (
                        <button
                          type="button"
                          className="text-accent hover:underline"
                          disabled={busy}
                          onClick={() =>
                            run(async () => {
                              const result = await compareSavedModelVersions(
                                selected.id,
                                previous.version,
                                v.version,
                              );
                              setDiff({
                                from: previous.version,
                                to: v.version,
                                assumptionChanges: result.assumptionChanges,
                              });
                              return `Compared v${previous.version} with v${v.version}.`;
                            })
                          }
                        >
                          vs v{previous.version}
                        </button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>

            {diff && (
              <div className="border-ink/10 mt-3 rounded-md border p-3">
                <h4 className="text-ink/70 text-xs font-medium">
                  Changes from v{diff.from} to v{diff.to}
                </h4>
                {diff.assumptionChanges.length === 0 ? (
                  <p className="text-ink/50 mt-1 text-xs">No assumptions changed.</p>
                ) : (
                  <table className="mt-1 w-full text-xs">
                    <tbody>
                      {diff.assumptionChanges.map((c) => (
                        <tr key={c.path}>
                          <td className="text-ink/70 py-0.5 pr-2 font-mono">
                            {c.path.replace(/^assumptions\./, '')}
                          </td>
                          <td className="text-ink/50 pr-2">{formatChangeValue(c.before)}</td>
                          <td className="text-ink">→ {formatChangeValue(c.after)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
