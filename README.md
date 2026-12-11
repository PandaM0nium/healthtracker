# My Health Tracker (GitHub Pages + Supabase)

A phone-friendly web app to record weight, blood glucose, blood pressure, pulse, and notes; view line charts; review history; and export a CSV backup. Supabase provides sign-in and cloud storage so records sync between devices. GitHub Pages hosts the website only.

## Important privacy note

These are sensitive health records. The database is protected by Supabase Auth and Row Level Security (RLS), so signed-in users can only read, add, or delete their own rows. Keep your password private and enable email confirmation. The Supabase **anon/public key** is intended for browser use when RLS is configured correctly. **Never use or publish a `service_role` key.** This is a personal tracker, not a medical device; it does not provide diagnosis or treatment advice.

## 1. Create the database

1. Create a project at https://supabase.com/ and keep its database password private.
2. In the Supabase project, open **SQL Editor**.
3. Paste the contents of `supabase-setup.sql` and run it.
4. In **Project Settings → API** (or the project's API keys/settings page), copy the **Project URL** and **anon/public key**. Do not copy a service-role/secret key.
5. Open `app.js` and replace these two placeholder strings near the top:

   ```js
   const SUPABASE_URL = 'YOUR_SUPABASE_PROJECT_URL';
   const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_PUBLIC_KEY';
   ```

6. In Supabase **Authentication → URL Configuration**, set your Site URL to your GitHub Pages URL after you know it (for example, `https://YOUR-USERNAME.github.io/health-tracker/`). Add that same URL to the Redirect URLs list. If email confirmation is enabled, use the confirmation link sent to your email.
7. For extra account security, use a strong, unique password. You can disable public sign-ups after creating your own account if you do not need other accounts.

## 2. Publish on GitHub Pages

1. Create a new GitHub repository, for example `health-tracker`. If you want the code repository private, note that GitHub Pages availability for private repositories depends on your GitHub plan/settings; a public repository is the simplest Pages setup. The source contains no service-role key or health entries.
2. Upload the files in this folder (`index.html`, `style.css`, `app.js`, `supabase-setup.sql`, `README.md`) to the repository root. Do not upload personal health data or exports.
3. In the repository, open **Settings → Pages**. Under build/deployment, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
4. Wait for deployment. Your site will be at a URL like `https://YOUR-USERNAME.github.io/health-tracker/`.
5. Add that exact URL to Supabase Authentication URL Configuration as described above, then open the site on your Android phone and sign in.
6. On Android Chrome, use **⋮ → Add to Home screen** (wording can vary) to make it easier to open like an app.

## 3. Use it

- Enter a date/time and at least one measurement. Weight is in **kg**, glucose in **mg/dL**, blood pressure as systolic/diastolic in **mmHg**.
- Glucose timing is optional. For blood pressure, enter both systolic and diastolic or neither.
- Choose a chart metric to view its trend. Blood pressure shows systolic and diastolic lines.
- Use **Export CSV** regularly as a personal backup. Deleting a row cannot be undone from the app.

## Troubleshooting

- **Setup needed**: check that both Supabase values in `app.js` were replaced and saved.
- **Invalid login / email not confirmed**: check your email and Supabase Authentication settings.
- **Not authorized / permission denied**: run `supabase-setup.sql` and verify RLS policies exist on `public.health_entries`.
- **Login redirect problems**: add the exact GitHub Pages URL (including the repository path and trailing slash if shown) to Supabase Redirect URLs.
- **Graphs don't appear**: confirm internet access; Chart.js and Supabase JS are loaded from jsDelivr CDN.

## Technical notes

- Static frontend: HTML, CSS, JavaScript, Chart.js.
- Authentication and cloud database: Supabase.
- No measurements are saved in local browser storage; data is fetched from the authenticated database.
- The chart displays up to 2,000 recent entries returned by the database query.
