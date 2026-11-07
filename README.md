# MasCodeX Studio v8 — Vercel Cloud Edition

A deployable Vite + React AI workspace built from MasCodeX Studio v7. Includes **private login**, 11 assistant modes, multi-turn AI chat, saved conversations and notes, project files, multi-file import, cloud persistence, project-type detection, JS/TS/JSON syntax parsing, review-before-apply AI file proposals, and ZIP exports.

> This is an owner-controlled cloud edition, not a cloud terminal. Docker, Java compilation, Maven/Gradle/npm execution and interactive console programs are **intentionally disabled on Vercel**. Continue using Studio v7 locally for Docker execution, exporting/importing project ZIPs to move files between editions. No backend can safely execute arbitrary submitted code in a Vercel Function without a separate isolated worker service.

## 0. Security prerequisites

- **Revoke any OpenAI API key previously pasted into chats/logs and create a replacement.** Do not put the secret in `VITE_` variables or git.
- Protect your Supabase account with MFA and disable public self-service signups for your private app. Create your personal user in the Supabase Dashboard under Authentication > Users.
- Set OpenAI project-level spend limits and monitor usage. Web research uses extra API credits.
- Keep `supabase/schema.sql` row-level security policies enabled.

## 1. Create Supabase project and database

1. Create a project at https://supabase.com/dashboard.
2. SQL Editor > New query: paste and run `supabase/schema.sql` (once on a new project).
3. Authentication > Providers: configure Email and disable public sign-up. Under Authentication > Users create your private account or invite it. Set its password using the supported Supabase user flow.
4. Project Settings > API: copy the project URL and *publishable/anon* key. This key is meant for browser use *with RLS*. **Never copy a Supabase service-role/secret key into the browser.**

## 2. Configure the environment locally

```bash
npm install
cp .env.example .env.local
```

Edit `.env.local` (do not paste secrets in chat):

```env
OPENAI_API_KEY=your_new_private_openai_key
OPENAI_MODEL=gpt-4.1-mini
OWNER_EMAIL=your-email@example.com
VITE_SUPABASE_URL=https://yourproject.supabase.co
VITE_SUPABASE_ANON_KEY=your_publishable_or_anon_key
PORT=3001
```

Run in **two terminals**:

```bash
npm run server
```

```bash
npm run dev
```

Visit http://127.0.0.1:5173 and sign in. For Vercel-like routing, also test the actual cloud deployment; local Vite proxy calls Express directly.

## 3. Deploy on Vercel

1. Push **this folder** to a private GitHub repository. Never commit `.env.local`, backups, exported projects, or credentials. Review `git status` before pushing.
2. Open https://vercel.com/new and import the repo. Select **Vite** framework. Root directory is the folder containing this README, `package.json`, `api/`, `src/`, and `vercel.json`.
3. Build command: `npm run build`; output directory: `dist` (also in `vercel.json`).
4. In Vercel Project Settings > Environment Variables, add:
   - `OPENAI_API_KEY` (secret; server-side only)
   - `OPENAI_MODEL` = `gpt-4.1-mini`
   - `OWNER_EMAIL` = the exact email of your private Supabase account
   - `VITE_SUPABASE_URL` (Supabase project URL)
   - `VITE_SUPABASE_ANON_KEY` (Supabase publishable/anon key)
5. Enable for the intended environments. Deploy **preview first**, sign in, send a small AI prompt, create/edit a file and export ZIP.
6. Only promote or deploy to production after testing the preview, checking Vercel Function logs and confirming RLS is effective.

**Important:** Vite `VITE_` variables are embedded in the browser bundle; ONLY put the Supabase publishable/anon key there. `OPENAI_API_KEY` must remain on the Vercel backend.

## 4. Test checklist

- `npm run build` passes on your Mac.
- `GET /api/health` returns JSON.
- Login rejects incorrect password; unauthenticated `/api/workspace/general/files` returns 401.
- Login succeeds with your owner account. AI replies to a short prompt.
- Create a project, save `Hello.java` and `src/App.tsx`, refresh, see files remain.
- Create and switch between chats, refresh or sign in on another device, see cloud-saved notes and chat history.
- Syntax-check a `.ts` file, generate an AI proposed file, review it and apply.
- ZIP download includes the correct files.
- The Build & Test cloud panel reports local-only availability; no arbitrary commands execute in Vercel.

## 5. Moving your existing v7 data

**Chats and notes:** Open v7 > Export backup JSON. In v8 > Settings > Restore backup. Wait for cloud sync after saving. Keep your original backup separately.

**Project source files:** In v7, export each project ZIP. Extract that ZIP locally and in v8 use Project files > Import files. Files created in v7's local `workspace-projects/` directory are not automatically uploaded. Only import trusted text source files (80 KB per file, 250 files/project, 3 MB/project).

**Caution:** Cloud chat state uses debounced, last-write-wins synchronization. Avoid editing the same account simultaneously from two devices; export backups periodically. The cloud edition saves message text and attached source contents to Supabase, and sends relevant chat/source text to OpenAI when you ask it to help. Do not upload credentials or sensitive customer data.

## 6. Limitations / production work still required

- No build, runtime preview, Docker or interactive Python/Java console on Vercel. Use v7 locally or provision a separately authenticated, isolated external worker.
- Cloud checks parse JS/TS/JSON syntax only (not full type-checks or tests).
- No built-in generation of native DOCX, PDF, XLSX or PPTX outputs; the assistant can produce text, source code and CSV content.
- No automatic provider account actions; no Gmail, GitHub, finance, app-store or file-system agent access without dedicated integrations and explicit permission.
- Cloud workspace state has last-write-wins sync and a 3 MB/project file limit. For teams or larger projects, migrate to normalized chat tables and object storage.
- No automated browser E2E, abuse/security audit or live Vercel deployment was possible in the packaging environment. Before public availability: set spend limits, confirm signup restrictions, test RLS and authorization, and monitor errors.
- Vercel Function request duration and response budgets vary by plan. Long AI generations can time out; ask for smaller file sets.

## Project structure

- `src/`: React UI, auth gate and API-aware workspace
- `api/index.ts`: single Vercel Function entry point
- `server/cloudApi.ts`: authenticated Express API
- `server/dev.ts`: local server
- `supabase/schema.sql`: DB schema + owner-only RLS
- `vercel.json`: API rewrite and SPA fallback
- `server/projectDetect.ts`: read-only project detection

## Diagnostics

- **Missing .env.example**: open the correct v8 project root.
- **EADDRINUSE :3001**: stop the older MasCodeX server with Control+C.
- **401 from /api/chat**: check Supabase login/token, not your OpenAI key. **403** means the account email does not match `OWNER_EMAIL`.
- **OpenAI 401**: check/revoke/replace the server-side API key.
- **Workspace DB errors**: ensure SQL was run and RLS policies created.
- **Vercel 404 for /api/chat**: confirm `api/index.ts` was deployed and `vercel.json` rewrites are active; check function logs.
