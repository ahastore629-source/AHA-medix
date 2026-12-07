# AHA Medix — Vercel backend starter

## Included
- `server.js`: Express API + static file server
- `package.json`: Node dependencies and scripts
- `vercel.json`: Vercel Node function routing
- `.gitignore`: excludes secrets and generated files
- `public/admin.html` and `public/client.html`: your uploaded HTML files, copied unchanged
- `public/index.html`: simple start page
- `database.sql`: MySQL table for JSON records
- `.env.example`: environment variable template

## Important current limitation
The supplied Admin and Client HTML files still use browser `localStorage` for account data. They do not call this API yet. Therefore uploading/deploying this folder alone does **not** synchronize POS data between computers. The API is a backend starter; the frontend must be changed to read/write through the API before cross-device synchronization works.

## Local run
1. Install Node.js 20 or newer.
2. Create a MySQL database and import `database.sql` using phpMyAdmin or your MySQL tool.
3. Copy `.env.example` to `.env` and fill in your real MySQL details and a long random `API_ACCESS_TOKEN`.
4. Run `npm install`.
5. Run `npm start`.
6. Open `http://localhost:3000`.

Do not commit `.env`.

## Deploy to Vercel
1. Push this project to a **Private** GitHub repository.
2. In Vercel, import that repository.
3. Add the MySQL and API environment variables from `.env.example` in Project Settings → Environment Variables.
4. Deploy.
5. Test `/api/health`. Test `/api/db-check` with the API token only from a secure server-side tool, not by putting the token in browser HTML.

## Database
Vercel's filesystem is not persistent storage. Use an external hosted MySQL database. Do not expect local files on a Vercel function to store pharmacy records permanently.

## Security
- Keep the GitHub repository private.
- Never commit `.env`, database passwords, API tokens, or real patient/customer data.
- The API routes under `/api/data` require `Authorization: Bearer <API_ACCESS_TOKEN>`. Do not expose this server token in frontend JavaScript. A proper user login/session layer is required before exposing data operations to browser clients.
