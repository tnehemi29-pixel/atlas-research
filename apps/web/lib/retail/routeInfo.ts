import type { RetailEvent } from './beta';

const TAB_EVENTS: Record<string, RetailEvent> = {
  '': 'view_company',
  financials: 'view_financials',
  valuation: 'view_valuation',
  believe: 'view_believe',
  peers: 'view_peers',
  risks: 'view_risks',
  ask: 'view_ask',
};

/** Maps a Retail path to its view event, the ticker if any, and a page key
 * with the ticker replaced by "[ticker]" so feedback groups by page. */
export function retailRouteInfo(pathname: string): {
  event: RetailEvent | null;
  ticker: string | null;
  page: string;
} {
  const company = /^\/retail\/company\/([^/]+)(?:\/([^/]+))?\/?$/.exec(pathname);
  if (company) {
    const ticker = decodeURIComponent(company[1]!).toUpperCase();
    const tab = company[2] ?? '';
    return {
      event: TAB_EVENTS[tab] ?? null,
      ticker,
      page: `/retail/company/[ticker]${tab ? `/${tab}` : ''}`,
    };
  }
  if (pathname === '/retail' || pathname === '/retail/')
    return { event: 'view_home', ticker: null, page: '/retail' };
  if (pathname.startsWith('/retail/learn'))
    return { event: 'view_learn', ticker: null, page: '/retail/learn' };
  return { event: null, ticker: null, page: pathname.slice(0, 200) };
}
