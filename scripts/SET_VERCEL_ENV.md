# Set Vercel Environment Variables for Backend

Add these to your backend Vercel project (Deployment → Settings → Environment Variables) so OAuth and other features work when deployed.

Required env vars:

- `FRONTEND_URL` = https://your-frontend.vercel.app (so emails and redirects go to the correct frontend)
- `BACKEND_URL` = https://spend-right-backend.vercel.app (set this to your backend public URL if needed for OAuth callback)

Optional / Test env:

- `API_URL` = https://spend-right-backend.vercel.app/api/v1 (used by some tests and scripts)

## Using Vercel CLI (interactive)
1. npm i -g vercel
2. vercel login
3. vercel env add FRONTEND_URL production (paste your frontend URL)
4. vercel env add BACKEND_URL production (paste your backend URL)

## Non-interactive / CI-friendly (PowerShell example)
Requires `VERCEL_TOKEN` in environment.

```powershell
vercel env add FRONTEND_URL production --value "https://your-frontend.vercel.app" --token $env:VERCEL_TOKEN
vercel env add BACKEND_URL production --value "https://spend-right-backend.vercel.app" --token $env:VERCEL_TOKEN
vercel env add API_URL production --value "https://spend-right-backend.vercel.app/api/v1" --token $env:VERCEL_TOKEN
```

After setting env vars, redeploy your backend on Vercel to pick them up.