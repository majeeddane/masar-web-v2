# Masar update (changed files only)

1. Unzip this file. Open the `masar-update` folder.
2. On GitHub: repo majeeddane/masar-web-v2 > Add file > Upload files.
3. Drag everything INSIDE the `masar-update` folder (src, package.json, etc.) into the page. Folders keep their paths.
4. Commit directly to main. Vercel redeploys by itself.
5. Delete the 2 files listed in DELETE-THESE-2-FILES.txt (open each file on GitHub > trash icon > commit).
6. Vercel > Project > Settings > Environment Variables: see below, then Redeploy.

Env vars (Vercel):
- NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY: already set, do not change.
- ADMIN_PASSWORD (new, a strong password): without it the admin panel stays locked.
- SUPABASE_SERVICE_ROLE_KEY: only needed for the admin panel and the job sync.
- CRON_SECRET (long random text): only when you want the daily Jobiba sync. Until it is set the daily cron does nothing (safe).
- OPENAI_API_KEY: only for the article generator. The site builds without it.
- NEXT_PUBLIC_SITE_URL (optional): your final domain. Default is https://masar-web-v2.vercel.app.
