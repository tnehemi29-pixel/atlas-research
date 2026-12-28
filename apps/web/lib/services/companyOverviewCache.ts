import { cache } from 'react';
import { getCompanyOverview } from './companyService';

/** getCompanyOverview, deduplicated within one request so the company layout
 * and the page under it share a single load. */
export const loadCompanyOverview = cache((ticker: string) => getCompanyOverview(ticker));
