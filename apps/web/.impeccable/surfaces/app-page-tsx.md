---
version: 1
slug: "app-page-tsx"
primary_target: "app/page.tsx"
related_targets: ["components/home/HomeSearch.tsx"]
---

# Surface: Homepage (/)

Scope: the public homepage. Mode: persuade. Audience: individual investors and analysts, equal weight, often signed out.
Job: understand what Atlas is, search a company (open to all), choose Retail or Enterprise and create a free account.
Proof: the product itself; no testimonials or counts exist. Demonstration data is a fictional company labelled "Sample data".
Constraints: reuse ink/paper/bg/accent tokens and Georgia serif (Enterprise), emerald + sans (Retail); keep the not-investment-advice line; search stays public; every other route needs an account.

## Direction contract

THESIS: One filing, read two ways. The page refuses the category default of a headline over three feature cards; instead the split itself is the demonstration, the same sample company shown through Retail and through Enterprise side by side.

OWN-WORLD: Two fields meeting at a seam. Left is a solid emerald-900 field with white sans type and a plain-language reading; right is paper with ink Georgia headings, tabular figures and citation chips in accent. Above them, the bg ground carries the serif headline and the search.

STORY: The visitor reads the line, sees search works now, sees the same company explained two ways, recognises which reading is theirs, and creates a free account on that side (or opens the product if signed in).

FIRST VIEWPORT: Serif headline, search with example tickers, and (lg+) a sample filing page whose highlighted sentence carries both products' readings; this header sheet is the first-screen demonstration (user asked for a less plain top half, round 3), so the split and its demo windows may start at or below the fold. Primary action is the search input; each half ends in its own account button.

FORM: One company, two views; position 5 of 7 in the grounded list (dealt lead); seed:6bcba3cfcfbcddc1.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
