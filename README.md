# StudyBuddy

A web app that helps students keep track of courses, assignments and exams, and suggests what to work on next.

Team: Steve Guachun, Shreyas Potturu, Viet Hoang


Requires **Node.js 22.13 or newer** (we use Node's built-in SQLite). Check with `node -v`.

```bash
npm install        # installs all three packages
npm run dev        # API on :3001 and React app on http://localhost:5173
```

Open http://localhost:5173, create an account, add a course, then add tasks.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the API and the client together, with reload on save |
| `npm test` | Runs every test (shared, server, client) |
| `npm run typecheck` | Type-checks all packages |
| `npm run build` then `npm start` | Production mode: one server on :3001 serves both the app and the API |

The database is a single SQLite file at `server/data/studybuddy.db`, created automatically on first run. Delete it to start fresh. Set `DATABASE_PATH` or `PORT` to override.

## Deploying

The app deploys as **one Node service**: the server serves the built React app and the API together. The only special requirement is a **persistent disk** for the SQLite file. Without one, every redeploy wipes all accounts and tasks.

Settings for any host (Railway, Render, Fly.io, ...):

| Setting | Value |
| --- | --- |
| Build command | `npm install && npm run build` |
| Start command | `npm start` |
| Persistent volume | mounted at `/data` |
| Environment variable | `DATABASE_PATH=/data/studybuddy.db` |
| Health check path | `/api/health` |

The host provides `PORT` automatically. Sessions use `Secure` cookies in production, so the site must be served over HTTPS (all of these hosts do that by default).

## Architecture

```
┌──────────────────────────── Browser ────────────────────────────┐
│  client/  React + Vite                                          │
│  Pages → api.ts (fetch) ──────────────┐                         │
└───────────────────────────────────────┼─────────────────────────┘
                                        │ HTTP JSON  /api/*
                                        │ cookie: sb_session
┌───────────────────────────────────────▼─────────────────────────┐
│  server/  Express 5 (Node 22)                                   │
│  middleware → routers → SQL                                     │
└───────────────────────────────────────┬─────────────────────────┘
                                        │ node:sqlite
                               ┌────────▼────────┐
                               │  studybuddy.db  │
                               └─────────────────┘

        shared/  ← imported by BOTH client and server
        (types, validation, ranking, dates, calendar)
```

In production one Node server serves both the built React app and the API.

### Client

```
main.tsx
 └─ AuthProvider (auth.tsx)        who is logged in
     └─ App.tsx  (React Router)
         ├─ /login              LoginPage
         └─ RequireAuth ─ Layout (top bar + nav)
             ├─ /               DashboardPage    ranked tasks, stats, reorder, .ics export
             ├─ /plan           WeeklyPlanPage   tasks spread across the week
             ├─ /courses        CoursesPage      + CourseForm
             ├─ /completed      CompletedPage
             └─ /tasks/new, /tasks/:id/edit   TaskEditorPage + TaskForm
```

Data flows one way: a page loads data with `useLoad` → `api.ts` → server, then renders it. Changes go back through `api.ts`, and the page updates its own state.

### Server

```
express.json → cookieParser → loadSession
  ├─ GET  /api/health
  ├─ /api/auth     auth.ts     register, login, logout, me
  ├─ /api/courses  courses.ts  CRUD          ┐ requireAuth
  └─ /api/tasks    tasks.ts    CRUD + order  ┘ (user only sees own data)
  errorHandler     errors.ts   HttpError → JSON {error}
```

Each router validates input with the `shared` schemas, runs SQL filtered by `user_id`, and returns JSON. Passwords are hashed with scrypt; session tokens are random and stored hashed.

### Database

```
users ──< sessions
  │
  ├──< courses ──< tasks
  └──────────────< tasks   (user_id on tasks too, for fast ownership checks)
```

Deleting a user or course cascades to everything under it.

## Project layout

```
shared/   Code used by both sides: ranking model, validation schemas, types
  src/rankTasks.ts     Weighted priority model (from the model design notes)
  src/priority.ts      Applies a user's manual order on top of the suggested ranking
  src/weeklyPlan.ts    Groups active tasks into a Monday–Sunday plan
  src/schemas.ts       Zod schemas: the same validation runs in forms and the API
  src/calendar.ts      Builds the .ics file for "Export to calendar"
server/   Express REST API + SQLite
  src/app.ts           Wires up middleware and routes
  src/auth.ts          Register / login / logout, cookie sessions, requireAuth
  src/courses.ts       /api/courses CRUD
  src/tasks.ts         /api/tasks CRUD + manual order
  src/db.ts            Schema and connection
client/   React + Vite frontend
  src/pages/           Dashboard, Weekly plan, Courses, Completed, Task editor, Login
  src/components/      TaskForm, CourseForm, Layout, ...
  src/api.ts           Typed fetch wrapper for the API
```

## Features → where they live

| # | Feature | Code |
| --- | --- | --- |
| 1 | Course management | `server/src/courses.ts`, `client/src/pages/CoursesPage.tsx` |
| 2 | Assignment & exam management | `server/src/tasks.ts`, `client/src/components/TaskForm.tsx`, `TaskEditorPage.tsx` |
| 3 | Progress tracking / completed view | Status select on the dashboard, `CompletedPage.tsx` |
| 4 | Upcoming work dashboard | `client/src/pages/DashboardPage.tsx` |
| 5 | Priority suggestions | `shared/src/rankTasks.ts` |
| 6 | Manual priority override | `shared/src/priority.ts`, `PUT/DELETE /api/tasks/order`, ↑/↓ on the dashboard |
| 7 | Weekly study plan | `shared/src/weeklyPlan.ts`, `WeeklyPlanPage.tsx` |
| 8 | User separation | Every query filters by `user_id`; see `server/src/ownership.test.ts` |
| 9 | Validation & persistence | `shared/src/schemas.ts` (client + server), SQLite |

## Priority model

We use the weighted model in `shared/src/rankTasks.ts`:

```
score = dueScore + 20 × importance + 2 × min(estimatedHours, 10)
dueScore: overdue 100, today 90, ≤2 days 70, ≤7 days 40, later 10
```

Importance is 1 (low), 2 (medium) or 3 (high). A missing effort estimate counts as 0 hours. Completed tasks are excluded. Ties go to the earlier due date, then to task id.

**Manual override.** When a user moves tasks with ↑/↓, the full order is saved as `manual_rank`. The dashboard then says the order differs from the suggestion and shows each moved task's suggested position. A task created later still appears at its suggested position instead of at the bottom. "Use suggested order" clears the manual order.

## API

All routes are under `/api` and use JSON. Everything except `/auth/*` requires a signed-in session cookie. Requesting another user's course or task returns `404`. A validation failure returns `400 { error, fields: { fieldName: message } }`.

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/register` | `{ email, password }` → user, sets cookie |
| POST | `/auth/login` | `{ email, password }` → user, sets cookie |
| POST | `/auth/logout` | |
| GET | `/auth/me` | Current user or 401 |
| GET / POST | `/courses` | `{ name, section?, color? }` |
| GET / PATCH / DELETE | `/courses/:id` | Deleting a course deletes its tasks |
| GET | `/tasks?status=active\|complete` | |
| POST | `/tasks` | `{ title, courseId, type, dueDate, estimatedHours?, importance, status? }` |
| GET / PATCH / DELETE | `/tasks/:id` | PATCH accepts any subset of fields |
| PUT | `/tasks/order` | `{ taskIds: [...] }`: the user's active tasks, top to bottom |
| DELETE | `/tasks/order` | Reset to the suggested order |
