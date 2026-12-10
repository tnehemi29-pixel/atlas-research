import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth/session', () => ({ getCurrentUser: vi.fn() }));
vi.mock('@/lib/db', () => ({
  db: { productEvent: { create: vi.fn() }, betaFeedback: { create: vi.fn() } },
}));

import { getCurrentUser } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { POST as postEvent } from './events/route';
import { POST as postFeedback } from './feedback/route';

const req = (body: unknown, ip = '10.0.0.1') =>
  new Request('http://localhost/api', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'x-forwarded-for': ip },
  });

describe('beta routes', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'u1' } as never);
  });

  it('stores a listed event with the account id and nothing else', async () => {
    const res = await postEvent(req({ event: 'view_believe', ticker: 'cost', extra: 'ignored' }));
    expect(res.status).toBe(204);
    expect(db.productEvent.create).toHaveBeenCalledWith({
      data: { userId: 'u1', event: 'view_believe', ticker: 'COST' },
    });
  });

  it('rejects an unlisted event', async () => {
    expect((await postEvent(req({ event: 'mouse_moves' }))).status).toBe(400);
    expect(db.productEvent.create).not.toHaveBeenCalled();
  });

  it('records anonymous events without any identifier', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    await postEvent(req({ event: 'view_home' }, '10.0.0.2'));
    expect(db.productEvent.create).toHaveBeenCalledWith({
      data: { userId: null, event: 'view_home', ticker: null },
    });
  });

  it('stores quick feedback with a 1/3/5 rating', async () => {
    const res = await postFeedback(
      req({
        kind: 'quick',
        page: '/retail/company/[ticker]/believe',
        ticker: 'COST',
        answers: { clarity: 'confusing' },
        comment: 'Hard',
      }),
    );
    expect(res.status).toBe(201);
    expect(vi.mocked(db.betaFeedback.create).mock.calls[0]![0].data).toMatchObject({
      userId: 'u1',
      kind: 'quick',
      rating: 1,
      comment: 'Hard',
    });
  });

  it('rejects a survey with fields outside the schema', async () => {
    const res = await postFeedback(
      req({ kind: 'survey', page: '/retail/feedback', answers: { phone: '555' } }),
    );
    expect(res.status).toBe(400);
    expect(db.betaFeedback.create).not.toHaveBeenCalled();
  });

  it('rate-limits feedback per user', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'spammer' } as never);
    const body = { kind: 'quick', page: '/retail', answers: { clarity: 'okay' } };
    for (let i = 0; i < 30; i += 1) expect((await postFeedback(req(body))).status).toBe(201);
    expect((await postFeedback(req(body))).status).toBe(429);
  });
});
