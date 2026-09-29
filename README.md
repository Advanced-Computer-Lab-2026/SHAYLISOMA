# Advisa — University Schedule Management System

*Advising, simplified.* Built by team SHAYLISOMA for ACL Winter 2026 (CSEN 704 / DMET 706). MERN stack: MongoDB · Express · React · Node.js.

> The full graded README (motivation, screenshots, API references, tests …) is written in Sprint 2.
> Team rules and conventions live in [`AGENTS.md`](AGENTS.md). Read it before your first commit.

## Getting started

**Requirements:** Node.js 22.12+ and your own MongoDB Atlas database.

```bash
git clone https://github.com/Advanced-Computer-Lab-2026/SHAYLISOMA.git
cd SHAYLISOMA
npm install                 # installs root, server and client (npm workspaces)
```

Create `server/.env` from the example and fill in the three required values:

```bash
cp server/.env.example server/.env          # Windows PowerShell: Copy-Item server/.env.example server/.env
```

| Variable | What to put |
|---|---|
| `MONGO_URI` | Your **own** Atlas database, e.g. `mongodb+srv://…/shaylisoma_yourname` |
| `JWT_SECRET` | Any random string of 32+ characters |
| `SEED_PASSWORD` | The password every seeded account will use (8+ characters) |

```bash
npm run seed                # ⚠️ wipes YOUR database and loads the demo data
npm run dev                 # API on http://localhost:5000, app on http://localhost:5173
```

Open http://localhost:5173. In development the login page lists the demo accounts; the password is your `SEED_PASSWORD`.

**`querySrv ECONNREFUSED` / `queryTxt ETIMEOUT` when connecting?** Your network blocks the DNS lookups that `mongodb+srv://` strings need. In Atlas go to **Connect → Drivers**, turn on **Legacy URI String**, and use that `mongodb://…` string in `MONGO_URI` (replace `<db_password>` and add your database name after the last `/`). The server prints these steps too.

| Role | Email |
|---|---|
| Administrator | `admin.demo@guc.edu.eg` |
| Coordinator | `coordinator.demo@guc.edu.eg` |
| Advisor | `advisor1.demo@guc.edu.eg` … `advisor5.demo@guc.edu.eg` |
| Normal Student | `normal.student.demo@student.guc.edu.eg` |
| Advising Student | `advising.student.demo@student.guc.edu.eg` |
| Deactivated (can't log in) | `inactive.student.demo@student.guc.edu.eg` |

## Scripts (run from the repo root)

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API (nodemon) and the React app (Vite) together |
| `npm run seed` | Rebuilds your database with the evaluation data |
| `npm run lint` | ESLint for server and client |
| `npm run format` | Prettier on the whole repo |
| `npm run build` | Production build of the client |

## Project layout

```
server/src   config · constants · models · routes → controllers → services · middleware · seed
client/src   theme · motion · components (layout, common) · features/<slice> · routes · hooks
```

In development, the **Design system** page (`/design-system`, in the sidebar) shows every shared component with copy-paste examples.
