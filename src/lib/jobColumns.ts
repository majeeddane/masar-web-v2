// Public job columns. The contact columns (phone, phone_number, contact_phone, email, contact_email)
// are deliberately NOT here: they are returned only by /api/jobs/[id]/contact after a click.
export const PUBLIC_JOB_COLUMNS =
    'id,title,title_ar,title_original,company_name,city,location,category,category_id,job_type,type,experience_level,salary_min,salary_max,salary_range,description,created_at,source_posted_at,source_expires_at,is_active,user_id,application_link';
