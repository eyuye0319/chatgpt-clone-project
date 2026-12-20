# Deploying

Live: frontend https://chatgpt-clone-evangadi.vercel.app, backend https://chatgpt-clone-evangadi-api.onrender.com

The app is deployed in three parts:

| Part     | Service                                         | Folder      |
| -------- | ----------------------------------------------- | ----------- |
| Database | [TiDB Cloud](https://tidbcloud.com) (free, MySQL compatible) | –           |
| Backend  | [Render](https://render.com) (free web service) | `backend/`  |
| Frontend | [Vercel](https://vercel.com) (free)             | `frontend/` |

Render has no free MySQL, so the database runs on TiDB Cloud. Aiven's free MySQL also works (see the note in step 1).

Do the steps in this order: each one needs an address from the step before.

## 1. Database (TiDB Cloud)

1. Sign up at https://tidbcloud.com, click **Create Resource** and choose **Starter** ("From $0/month"). Not Essential, Premium or Dedicated: those are paid. This project uses region Tokyo (ap-northeast-1).
2. Click **Connect**. Choose **Public** endpoint and **General** connection, then **Generate password**. Copy the host, port (4000), user and password somewhere safe (never into a screenshot: if it leaks, use **Reset password**).
3. Let Render connect: in the cluster, **Settings → Networking → Add rule → Add Access from Anywhere** → **Save**. Render's addresses change, so the password is what protects the database.
4. Create the tables from your computer. In PowerShell, in the `backend` folder:

   ```powershell
   $env:DB_HOST="<host>"; $env:DB_PORT="4000"; $env:DB_USER="<user>"
   $env:DB_PASSWORD="<password>"; $env:DB_NAME="chatgpt_clone"; $env:DB_SSL="true"
   npm run db:setup
   ```

   In Git Bash, put the values in front of the command instead:

   ```bash
   DB_HOST="<host>" DB_PORT=4000 DB_USER="<user>" DB_PASSWORD='<password>' DB_NAME=chatgpt_clone DB_SSL=true npm run db:setup
   ```

   It prints `Database ready. Tables: attachments, chats, conversations, projects`. These values override your local `.env` only for this terminal, so close it afterwards. Without them the command just checks your local database.

> **Aiven instead of TiDB:** also set `DB_SSL_CA` to the CA certificate from Aiven's overview page, on one line with `\n` in place of each line break.

## 2. Backend (Render)

1. Sign up at https://render.com with GitHub and click **New → Web Service**. Pick the `chatgpt-clone-project` repository.
2. Settings:
   - **Name:** `chatgpt-clone-evangadi-api`
   - **Region:** Singapore (closest to the Tokyo database)
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free (the bar at the bottom must say $0 / month)
3. **Environment Variables:**

   | Name                    | Value                                  |
   | ----------------------- | -------------------------------------- |
   | `DB_HOST`               | TiDB host                              |
   | `DB_PORT`               | `4000`                                 |
   | `DB_USER`               | TiDB user                              |
   | `DB_PASSWORD`           | TiDB password                          |
   | `DB_NAME`               | `chatgpt_clone`                        |
   | `DB_SSL`                | `true`                                 |
   | `GEMINI_API_KEY`        | your Gemini key                        |
   | `GEMINI_MODEL`          | same as in your local `.env`           |
   | `GEMINI_FALLBACK_MODEL` | same as in your local `.env`           |
   | `CORS_ORIGIN`           | leave empty for now (set in step 4)    |

   Don't set `PORT`: Render sets it. Type the names carefully: if `DB_SSL` is missing, TiDB refuses the connection with an "insecure transport ... serverless tier clusters" error and the deploy fails with "Exited with status 1".
4. Click **Create Web Service**. When the log says `Connected to MySQL database`, open the address Render shows (here `https://chatgpt-clone-evangadi-api.onrender.com`). It should answer `ChatGPT Clone backend is running`.

A free Render service sleeps after 15 minutes without visits, so the first request after a break takes about a minute.

## 3. Frontend (Vercel)

1. Sign up at https://vercel.com with GitHub and click **Add New → Project**. Import the `chatgpt-clone-project` repository.
2. Settings:
   - **Project Name:** `chatgpt-clone-evangadi`, so the address is https://chatgpt-clone-evangadi.vercel.app. (A name someone else already uses gets random letters added, e.g. `chatgpt-clone` and `chatgpt-clone-project` are taken.)
   - **Root Directory:** `frontend` (Vercel then detects Vite)
   - **Environment Variable:** `VITE_API_URL` = your Render address plus `/api`, here `https://chatgpt-clone-evangadi-api.onrender.com/api`
3. Click **Deploy**.

`frontend/vercel.json` sends every path to the React app, so share links (`/share/...`) open correctly.

## 4. Connect them

In Render, open the backend's **Environment** and set `CORS_ORIGIN` to your Vercel address: `https://chatgpt-clone-evangadi.vercel.app` (no `/` at the end). Save; Render restarts the backend. From then on, only your frontend can call the API from a browser.

## 5. Password reset emails

"Forgot password?" sends an email. Render's free plan blocks normal email (SMTP), so the backend uses an email service's web API: **EmailJS** (recommended: it sends from your own Gmail) or **Brevo**. Locally you can skip both: the reset link is then printed in the backend terminal.

### Option 1: EmailJS (recommended)

Free for 200 emails a month. The emails come from your own Gmail account.

1. Sign up at [emailjs.com](https://www.emailjs.com/).
2. **Email Services → Add New Service → Gmail → Connect Account**, and allow access with your Gmail. Save it and copy its **Service ID** (e.g. `service_abc123`).
3. **Email Templates → Create New Template.** Set:
   - **Subject:** `{{subject}}`
   - **Content:** switch the editor to **Code** (`<>`) and put only `{{{message_html}}}` (three braces)
   - **To Email** (on the right): `{{to_email}}`
   - **From Name:** `ChatGPT Clone`

   Save it and copy its **Template ID** (e.g. `template_xyz789`).
4. **Account → General:** copy the **Public Key**. On the same page, copy the **Private Key**: it is like a password, never put it in the frontend or in a screenshot.
5. **Account → Security:** turn on **"Allow EmailJS API for non-browser applications"** (the backend is not a browser) and save.
6. In Render, open the backend's **Environment** and add:

   | Key                   | Value                                          |
   | --------------------- | ---------------------------------------------- |
   | `EMAILJS_SERVICE_ID`  | from step 2                                    |
   | `EMAILJS_TEMPLATE_ID` | from step 3                                    |
   | `EMAILJS_PUBLIC_KEY`  | from step 4                                    |
   | `EMAILJS_PRIVATE_KEY` | from step 4                                    |
   | `APP_URL`             | `https://chatgpt-clone-evangadi.vercel.app` (no `/` at the end) |

7. Save; Render restarts the backend. Test it: **Log in → Forgot password?** with your own account's email.

### Option 2: Brevo

Free for 300 emails a day, but Brevo only sends after it has verified your phone by SMS, which may not arrive for some countries.

1. Sign up at [brevo.com](https://www.brevo.com/) (free plan) and verify your phone.
2. **Settings → Senders, Domains & Dedicated IPs → Senders → Add a sender:** your own email address. Brevo sends you an email to confirm it.
3. **Settings → SMTP & API → API Keys → Generate a new API key.** Copy it (it is shown only once).
4. In Render's **Environment** add `BREVO_API_KEY`, `EMAIL_FROM` (the sender address), `EMAIL_FROM_NAME` (`ChatGPT Clone`) and `APP_URL` as above.

If both are set, EmailJS is used. If an email does not arrive, Render's **Logs** show why the service refused it (never the keys). The first emails may land in spam.

## Updating

Every push to `main` redeploys both Render and Vercel automatically. If you change `VITE_API_URL`, redeploy the frontend in Vercel, because the address is built into the app.
