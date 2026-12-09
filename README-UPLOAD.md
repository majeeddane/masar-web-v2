# Masar update (changed files only)

1. Unzip this file. Open the `masar-update` folder.
2. On GitHub: repo majeeddane/masar-web-v2 > Add file > Upload files.
3. Drag everything INSIDE the `masar-update` folder (src, package.json, etc.) into the page. Folders keep their paths.
4. Commit directly to main. Vercel redeploys by itself.
5. Delete the 2 files listed in DELETE-THESE-2-FILES.txt (open each file on GitHub > trash icon > commit).

Env vars: nothing new to add. ADMIN_PASSWORD, CRON_SECRET, SUPABASE_SERVICE_ROLE_KEY, OPENAI_API_KEY are already set.
To use the article generator you must be logged into /admin first (it now requires the admin session).
