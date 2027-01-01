import type { MetadataRoute } from 'next';

/** Company pages are open to visitors, but a crawler walking every ticker
 * would use up the daily market-data allowance. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/company/', '/retail/company/'] },
  };
}
