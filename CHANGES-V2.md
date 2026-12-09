# masar-web-v2: batch 1 fixes
- Navbar: logo no longer cropped on mobile (object-contain, correct size). Guests see "تسجيل الدخول / حساب جديد"; dashboard, my ads, notifications, messages, profile show only when logged in.
- Home: German/non-Saudi jobs hidden (city filter in src/lib/format.ts), test article hidden, stats show real counts only (no fake 50/500/150 fallbacks; bar hidden if all zero).
- Unified formatting (src/lib/format.ts): Latin digits, DD/MM/YYYY, "N ر.س" salary, applied to ~25 files.
- Post categories shown in Arabic (General -> عام, Career Tips -> نصائح مهنية).
NOT done: the bad rows still exist in Supabase. To remove for good run `npm run purge:jobs` (check script first) and delete the test post in /admin.

## Batch 2: design audit fixes (fonts, layout, clipping)
- Audited 11 public pages at 1440px and 390px: no page-level horizontal scroll remains.
- globals.css: overflow-x clip on html/body (fixes /about mobile overflow 401 vs 390).
- Unified brand colour: green (/jobs hero, categories) and purple (/talents) and bright blue (/signup button) replaced with brand blue #115d9a + teal accent.
- /jobs: category counts no longer match every job when job.category is empty (was showing 198 for "مهندس").
- Category emoji with ZWJ sequences replaced with single emoji (they rendered blank on some devices).
- Not changed (needs real DB): /companies request returning 400 (likely profiles columns/order), verify in Supabase.

## Batch 3: safety changes
- Deleted src/services/saudiJobFetcher.service.ts (invented listings attributed to real companies) and seed script; removed the "saudi" source from the aggregator and admin actions.
- New: `npm run purge:fabricated -- --dry` then `npm run purge:fabricated` removes those rows from your DB (needs SUPABASE_SERVICE_ROLE_KEY in .env.local). `npm run purge:jobs` still removes test rows.
- /api/cron and /api/jobs/sync now require CRON_SECRET (fail closed). Set CRON_SECRET in Vercel env vars; Vercel Cron sends it automatically.
- /api/admin/smart-agent (scraped Bayt etc., public) disabled (410).
- /companies: the 400 came from querying profiles.role which does not exist in supabase_complete_setup.sql. Companies now come from active jobs; removed fake "12 jobs / 4.8 rating / verified" numbers.
- Remaining dark-green hero and #0084db buttons moved to brand blue.

## Batch 4: Saudi-only
- Foreign sources removed from aggregator and admin UI; see SAUDI-SOURCES.md.
- DB: all 1329 scraped foreign jobs deleted (backup JSON kept by the agent).
- Source: Jobiba Saudi feed wired into daily cron; categories + Arabic city mapping; fallback categorizer extended to all Masar categories.

## Batch 5: new homepage
- New hero with search (title/company + city) -> new /jobs/search page; category grid with icons; how-it-works; friendly empty state.

## Batch 6
- TypeScript: 17 errors -> 0.
- Messages page wired correctly (user_id param, empty state).
- SEO: robots.ts, sitemap.ts, metadata, JobPosting JSON-LD on job pages.
- Production build verified; all public pages have no horizontal overflow on 1440 and 390.

## Batch 7
- First Jobiba (Saudi) sync run: 15 jobs inserted into the live DB, categorised (fallback categoriser), cities in Arabic.
- /api/jobs/sync POST now requires CRON_SECRET (was open).
- Saved jobs: bookmark button on cards, /saved page (stored on the device, no login needed), navbar link.
- /jobs/search filters: city, category, job type, sort, clear.
- Job page: job type in Arabic, markdown stars removed.

## Batch 8
- Visible "المصدر: Jobiba" attribution (with link) on job page, search cards and JobCard.
- Visual check of login, signup, forgot/update password, post/job (desktop and mobile): no horizontal overflow.

## Batch 9 (release check, Jobiba sync safety)
- Full paginated read (follows next_url to the end; 15s timeout + 1 retry per page; 100-page and 45s caps mark the read INCOMPLETE).
- Jobs not seen in a COMPLETE read are set is_active=false (never deleted); returning jobs are reactivated. Incomplete/failed/capped/empty reads close nothing. Guard: closing >50% of active imported jobs at once is treated as a bad read.
- Only rows owned by the sync user AND with a https://jobiba.com/job/ link can be touched. Employer-posted jobs are never closed/deleted.
- purgeMockJobs no longer deletes jobs without application_link (this would have hit employer jobs); purgeAllJobs only deletes imported jobs.
- Closed job: hidden from search, category, city, sitemap, JSON-LD (noindex); direct link shows "هذه الوظيفة أُغلقت".
- Admin server actions now require a signed admin session; ADMIN_PASSWORD has no default ('admin' removed) - set it in Vercel.
- src/scripts/test-reconcile.ts = the release test.

## Batch 10
- /api/generate-post now requires the signed admin session (401 otherwise); build no longer needs OPENAI_API_KEY.

## Batch 11 (daily AI pipeline)
- Contacts (phone/email) are extracted by regex from the original text only; Saudi mobile numbers normalised to +966; AI never supplies contacts.
- AI (Gemini) rewrites/translates to Arabic into a fixed template; every field validated (category from the list, city Saudi, no links/emails/phones in AI text). Source text treated as untrusted data (prompt-injection safe).
- Parallel processing (5 at a time, 15s per job, 40s total budget); beyond the budget or on AI failure jobs are still published with deterministic formatting.
- Volume: JOBS_PER_RUN env (default 30, max 60) per daily run.
- Duplicate check fixed (the single .in() with ~900 URLs failed silently); now chunked, fail-closed, plus title+company dedupe.
