# Backend setup (Supabase)
1. **Project**: create a Supabase project in a region close to the UAE. Never commit keys. The anon key and URL are public by design; the service-role key must never leave Supabase secrets.
2. **Schema**: `supabase link --project-ref <ref> && supabase db push`.
3. **First admin** (SQL editor): `insert into user_roles (user_id, role) values ('<uuid>', 'admin');` Further roles are then assigned by admins (RLS restricts `user_roles` writes to admins).
4. **Auth settings (dashboard)**: enable Email OTP and confirmations; enable Phone provider + an SMS vendor for +971 numbers; OTP expiry 10 min; minimum password length 10; set Site URL and redirect URLs (Pages URL and custom domain); tighten rate limits for OTP/sign-in/recovery; enable CAPTCHA protection for auth if desired.
5. **Inquiries**: Verified email accounts can submit via the database function after applying the migrations. Staff can review and track requests in Administration → Contact inquiries. For guest access, deploy `submit-inquiry`; `supabase secrets set TURNSTILE_SECRET_KEY=… IP_SALT=<random> ALLOWED_ORIGINS=https://rosarahimi.github.io,https://roqiot.najahai.com`. Put the Turnstile **site key** in `VITE_TURNSTILE_SITE_KEY`.
6. **Backups**: enable daily backups / point-in-time recovery; run a restore drill quarterly.
7. **Account deletion**: rows in `deletion_requests` must be processed by an admin (delete the `auth.users` record cascades profile, designs, versions, devices). Retain commercial records as legally required — policy decision for NAJAH AI.
8. **Private storage** for previews/files is not used yet; when added, create a private bucket with owner-folder policies and validate MIME/size server-side.
