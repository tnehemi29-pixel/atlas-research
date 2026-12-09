import { getCurrentUser } from '@/lib/auth/session';
import { isAiConfigured } from '@/lib/ai/anthropicClient';
import { getRetailEntitlements } from '@/lib/entitlements';
import { AskAssistant } from '@/components/retail/AskAssistant';

export const dynamic = 'force-dynamic';

export default async function AskPage({ params }: { params: { ticker: string } }) {
  const user = await getCurrentUser();
  const entitlements = getRetailEntitlements(user);
  return (
    <AskAssistant
      ticker={params.ticker.toUpperCase()}
      aiConfigured={isAiConfigured()}
      signedIn={Boolean(user)}
      allowed={entitlements.features.aiAssistant && entitlements.aiQuestionsPerDay > 0}
      dailyLimit={entitlements.aiQuestionsPerDay}
    />
  );
}
