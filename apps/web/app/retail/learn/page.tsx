import { GLOSSARY, LESSON_GROUPS, type GlossaryEntry } from '@/lib/retail/glossary';

export const metadata = { title: 'Learn · Atlas Retail' };

export default function LearnPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Learn the terms</h1>
        <p className="mt-1 text-slate-600">
          Short lessons on every number Atlas Retail shows, in the order you meet them. The worked
          examples use the same formulas as the app.
        </p>
        <nav aria-label="Lesson groups" className="mt-4 flex flex-wrap gap-2 text-sm">
          {LESSON_GROUPS.map((g) => (
            <a
              key={g.title}
              href={`#${slug(g.title)}`}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-slate-700 hover:border-emerald-600 hover:text-emerald-700"
            >
              {g.title}
            </a>
          ))}
        </nav>
      </header>

      {LESSON_GROUPS.map((group) => (
        <section key={group.title} aria-labelledby={slug(group.title)} className="space-y-3">
          <div>
            <h2 id={slug(group.title)} className="scroll-mt-24 text-lg font-semibold">
              {group.title}
            </h2>
            <p className="text-sm text-slate-600">{group.intro}</p>
          </div>
          <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {group.keys.map((key) => {
              const entry: GlossaryEntry = GLOSSARY[key];
              return (
                <article key={key} id={key} className="scroll-mt-24 p-5 target:bg-emerald-50/60">
                  <h3 className="font-semibold">{entry.term}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">{entry.short}</p>
                  {entry.more && (
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{entry.more}</p>
                  )}
                  {entry.example && (
                    <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm leading-relaxed text-slate-700">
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
  );
}

function slug(title: string): string {
  return title.toLowerCase().replace(/[^a-z]+/g, '-');
}
