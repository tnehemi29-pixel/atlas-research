import { describe, expect, it } from 'vitest';
import { retailRouteInfo } from './routeInfo';

describe('retailRouteInfo', () => {
  it.each([
    ['/retail', { event: 'view_home', ticker: null, page: '/retail' }],
    [
      '/retail/company/cost',
      { event: 'view_company', ticker: 'COST', page: '/retail/company/[ticker]' },
    ],
    [
      '/retail/company/COST/believe',
      { event: 'view_believe', ticker: 'COST', page: '/retail/company/[ticker]/believe' },
    ],
    ['/retail/learn', { event: 'view_learn', ticker: null, page: '/retail/learn' }],
    ['/retail/models', { event: null, ticker: null, page: '/retail/models' }],
  ])('%s', (path, expected) => {
    expect(retailRouteInfo(path)).toEqual(expected);
  });
});
