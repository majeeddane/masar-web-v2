-- OPTIONAL, run ONLY after patch-6b is live and the site works.
-- Effect: logged-out visitors (public anon key) can no longer read the 5 contact columns of `jobs`.
-- Contacts are still delivered by /api/jobs/[id]/contact (server, service key) after the "show" click.
-- Limit: any visitor who signs up (logged-in role) can still read them through the API. A full lock needs a separate private table.

REVOKE SELECT ON public.jobs FROM anon;
GRANT SELECT (id, title, company_name, city, location, category, category_id, job_type, type, experience_level,
              salary_min, salary_max, salary_range, description, created_at, is_active, user_id, application_link)
      ON public.jobs TO anon;

-- ROLLBACK (instant undo if anything breaks):
-- GRANT SELECT ON public.jobs TO anon;
