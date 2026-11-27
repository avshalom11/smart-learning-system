# Smart Learning System – Student Academic Analytics

A full-stack web app that helps students track and improve their academic performance: grades, attendance, submissions, risk alerts, study habits and personalised recommendations.

**Live demo:** https://smart-learning-system-tau.vercel.app
Demo account: `demo@student.com` / `123456` (or sign up – every new account gets sample data).

## Team project

Built by a team of four Software Engineering students at **SCE – Shamoon College of Engineering** for the *IoT Project Management* course (May–June 2026), using Scrum sprints and user stories. Each member owned two features.

**My features (Avshalom Yefet):**
- **Risk Alerts** – an early-warning engine over grades, attendance and submissions: low grade, low attendance, declining grade trend, missing/late submissions and high-risk courses (composite risk score). Every alert carries a recommendation, with a persistent history (resolve / dismiss / reactivate), dashboard widget, filtering, sorting and pagination.
- **Study Habits Tracking** – study-session tracking with a compute-and-alert engine that detects consistency decline, shorter sessions and peak study hours.

Original team repository: [Liat493/ProjectManagement-Liat](https://github.com/Liat493/ProjectManagement-Liat) – full commit history is preserved here.

## Features

- Dashboard: overall average, submission rate, attendance, assignments due this week
- Grade averages, class comparison, submission rate and weekly schedule
- Risk Alerts and Alert History
- Heatmap analytics (attendance / grades per course and month)
- Study Habits tracking
- Smart Recommendations
- Authentication with secure server-side sessions

## Tech stack

TypeScript · React · Vite · Tailwind CSS · TanStack Query · Express 5 · PostgreSQL · Drizzle ORM · Zod · OpenAPI (Orval codegen) · pnpm workspaces

## Deployment

Originally built and hosted on Replit. Migrated to **Vercel** (static frontend + Express API as a serverless function) and **Neon** (serverless PostgreSQL) for persistent, always-on hosting:

- `api/index.mjs` – Vercel function that serves the Express API
- `artifacts/api-server/src/vercel.ts` – serverless entry; bootstraps a fresh database (session table, course catalog, demo account)
- `artifacts/api-server/build-vercel.mjs` – bundles the API with esbuild
- `vercel.json` – build, output and routing configuration

Required environment variables: `DATABASE_URL`, `SESSION_SECRET`, `REPLIT_DOMAINS` (the site's domain, used for the CORS allow-list).

## Project structure

```
artifacts/api-server        Express API (routes, alert / habits / recommendation engines)
artifacts/student-analytics React frontend
lib/db                      Drizzle schema (source of truth)
lib/api-spec                OpenAPI contract
lib/api-client-react        Generated React Query hooks
lib/api-zod                 Generated Zod schemas
```
