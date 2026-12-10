import { BetaSurvey } from '@/components/retail/BetaSurvey';

export const metadata = { title: 'Beta survey · Atlas Retail' };

export default function FeedbackPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Beta survey</h1>
        <p className="mt-1 text-slate-600">
          Seven short questions, about two minutes. Your answers decide what we fix and build next.
        </p>
      </header>
      <BetaSurvey />
    </div>
  );
}
