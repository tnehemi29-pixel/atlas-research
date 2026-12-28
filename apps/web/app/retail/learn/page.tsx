import { RetailBand } from '@/components/retail/ui';
import { GLOSSARY, LESSON_GROUPS, type GlossaryEntry } from '@/lib/retail/glossary';

export const metadata = { title: 'Learn · Atlas Retail' };

export default function LearnPage() {
  return (
    <div className="space-y-8">
      <RetailBand title="Learn the terms">
        Short lessons on every number Atlas Retail shows, in the order you meet them. The worked
        examples use the same formulas as the app.
      </RetailBand>
      <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav
          aria-label="Lessons"
          className="self-start lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto"
        >
          <ul className="flex flex-wrap gap-x-5 gap-y-2 lg:block lg:space-y-5">
            {LESSON_GROUPS.map((g) => (
              <li key={g.title}>
                <a
                  href={`#${slug(g.title)}`}
                  className="font-semibold text-slate-900 hover:text-emerald-800"
                >
                  {g.title}
                </a>
                <ul className="mt-1.5 hidden space-y-1.5 text-sm lg:block">
                  {g.keys.map((key) => (
                    <li key={key}>
                      <a
                        href={`#${key}`}
                        className="text-slate-600 hover:text-emerald-800 hover:underline"
                      >
                        {GLOSSARY[key].term}
                      </a>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </nav>
        <div className="max-w-2xl space-y-14">
          {LESSON_GROUPS.map((group) => (
            <section key={group.title} aria-labelledby={slug(group.title)} className="space-y-3">
              <div>
                <h2
                  id={slug(group.title)}
                  className="scroll-mt-24 text-2xl font-semibold tracking-tight"
                >
                  {group.title}
                </h2>
                <p className="mt-1 leading-relaxed text-slate-600">{group.intro}</p>
              </div>
              <div className="divide-y divide-slate-200 border-t border-slate-200">
                {group.keys.map((key) => {
                  const entry: GlossaryEntry = GLOSSARY[key];
                  return (
                    <article key={key} id={key} className="scroll-mt-24 py-6 target:bg-emerald-50">
                      <h3 className="text-lg font-semibold tracking-tight">{entry.term}</h3>
                      <p className="mt-1 leading-relaxed text-slate-800">{entry.short}</p>
                      {entry.more && (
                        <p className="mt-2 leading-relaxed text-slate-600">{entry.more}</p>
                      )}
                      {entry.example && (
                        <p className="mt-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm leading-relaxed text-slate-700">
                          <span className="font-medium text-slate-900">Example: </span>
                          {entry.example}
                        </p>
                      )}
                      {entry.watchOut && (
                        <p className="mt-2 text-sm leading-relaxed text-amber-800">
                          <span className="font-medium">Watch out: </span>
                          {entry.watchOut}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}

          <p className="text-xs text-slate-500">
            These lessons explain how Atlas calculates its numbers. They are not investment advice.
          </p>
        </div>
      </div>
    </div>
  );
}

function slug(title: string): string {
  return title.toLowerCase().replace(/[^a-z]+/g, '-');
}
