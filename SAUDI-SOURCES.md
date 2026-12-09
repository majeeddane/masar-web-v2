# Saudi-only job sources
Active source: Jobiba public feed for Saudi Arabia (https://jobiba.com/feeds/sa/feed.json), free, no key.
Their page https://jobiba.com/job-feeds offers the feeds to "job sites and aggregators", asks consumers to follow the next links
and remove jobs that no longer appear. Each job links back to its Jobiba page. Recommended: email Jobiba once to confirm
your use in writing and keep the "source" link visible on every job.

Daily flow (/api/cron, needs CRON_SECRET): fetch feed -> keep only Saudi locations -> skip jobs already stored (by link)
-> AI rewrite/translate to Arabic and pick one of the Masar categories (keyword fallback if no GEMINI_API_KEY)
-> save with city + category. Up to 15 new jobs per run (Vercel function time limit).

To add a source: write a function returning RawJobInput[] and add it to `saudiSources` in src/services/jobAggregator.service.ts.
Only use sources that allow storage. Careerjet/almehan.com (no storing, live search only) and Adzuna (licence needed) are NOT used.
