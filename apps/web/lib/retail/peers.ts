import {
  CompsTargetNotFoundError,
  fetchTargetAndPeers,
  getPeerCandidates,
} from '@/lib/services/compsDataService';
import { runComps } from '@/lib/comps/engine';
import type { CompsResult, PeerSelection } from '@/lib/comps/types';
import { ProviderNotConfiguredError, ProviderRequestError } from '@/lib/providers/fmp';

/** Same default peer-set size as the Enterprise comps page and quick comps. */
const PEER_COUNT = 6;

export type RetailPeersResult =
  | { status: 'ok'; comps: CompsResult }
  | { status: 'noPeers' }
  | { status: 'needsMarketData' }
  | { status: 'unavailable' };

/** Auto-selected peers run through the shared comps engine. Peer multiples
 * need share prices, so without a market-data provider this reports
 * `needsMarketData` instead of a partial table. */
export async function loadRetailPeers(ticker: string): Promise<RetailPeersResult> {
  try {
    const candidates = await getPeerCandidates(ticker);
    // Without a market-data provider, peer discovery only sees companies
    // already in the local database, so an empty list says nothing about
    // whether comparable companies exist.
    if (candidates.length === 0)
      return { status: process.env.FMP_API_KEY ? 'noPeers' : 'needsMarketData' };
    const { target, peers } = await fetchTargetAndPeers(
      ticker,
      candidates.slice(0, PEER_COUNT).map((c) => c.metrics.ticker),
    );
    if (peers.length === 0) return { status: 'noPeers' };
    if (target.price === null) return { status: 'needsMarketData' };
    const selections: PeerSelection[] = peers.map((metrics) => ({
      metrics,
      score: null,
      source: 'calculated',
      excluded: false,
    }));
    return { status: 'ok', comps: runComps({ target, peers: selections }) };
  } catch (error) {
    if (error instanceof ProviderNotConfiguredError) return { status: 'needsMarketData' };
    if (error instanceof CompsTargetNotFoundError) return { status: 'noPeers' };
    if (error instanceof ProviderRequestError) return { status: 'unavailable' };
    throw error;
  }
}
