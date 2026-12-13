import { getCurrentUser } from '@/lib/auth/session';
import { aiProviderInfo } from '@/lib/ai/aiClient';
import { getRetailEntitlements } from '@/lib/entitlements';
import { AskAssistant } from '@/components/retail/AskAssistant';

export const dynamic = 'force-dynamic';

export default async function AskPage({ params }: { params: { ticker: string } }) {
  const user = await getCurrentUser();
  const entitlements = getRetailEntitlements(user);
  // Only the label and data notice reach the browser; never the key or model config.
  const provider = aiProviderInfo();
  return (
    <AskAssistant
      ticker={params.ticker.toUpperCase()}
      aiConfigured={provider !== null}
      dataNotice={provider?.dataNotice ?? null}
      signedIn={Boolean(user)}
      allowed={entitlements.features.aiAssistant && entitlements.aiQuestionsPerDay > 0}
      dailyLimit={entitlements.aiQuestionsPerDay}
    />
  );
}
