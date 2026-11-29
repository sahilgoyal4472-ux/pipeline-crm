# PipelineCRM

A simplified full-stack CRM built for fast team pipeline management—featuring authenticated workspaces, contact management, a drag-and-drop INR deals Kanban board, follow-up task tracking with overdue highlights, and a live KPI dashboard.

## Features

- **Authentication & Route Protection**: Sign up, sign in, and sign out with `bcrypt` password hashing and HS256 JWTs stored in `httpOnly` `SameSite=Lax` cookies, enforced by both Edge middleware and server-side layout/API guards.
- **Contacts (User-Scoped)**: Create, edit, soft-delete, search (across name, email, company, and phone), filter by status, and paginate contacts. Every query is strictly scoped to the logged-in user.
- **Deals & Kanban Board (INR)**: Create, edit, and delete deals with amounts stored in integer paise and formatted in Indian Rupees (`₹`). Move deals across **Lead**, **Qualified**, **Proposal**, **Negotiation**, **Won**, and **Lost** via drag-and-drop or the card stage selector with optimistic UI updates.
- **Tasks & Overdue Tracking**: Create, edit, delete, filter (`All`, `Open`, `Overdue`, `Done`), and mark tasks as done. Tasks can optionally link to a contact or deal, and overdue open tasks are highlighted across both `/tasks` and `/dashboard`.
- **Dashboard & Analytics**: User-scoped KPI cards (**Open Pipeline** in INR, **Won Revenue**, **Win Rate**, **Overdue Tasks**), a **Deals by Stage (INR)** bar chart, and a priority tasks panel.

## Tech Stack

- **Framework**: Next.js 15 (App Router) + React 19 + TypeScript (strict mode)
- **Styling**: Tailwind CSS v4
- **Database & ORM**: SQLite + Prisma 6
- **Validation**: Zod
- **Auth & Security**: `bcrypt` + `jose` JWT in `httpOnly` cookies

## Setup Steps

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env` (or edit `.env` directly):

   ```bash
   cp .env.example .env
   ```

   Ensure `DATABASE_URL` and `JWT_SECRET` (minimum 16 characters) are set:

   ```env
   DATABASE_URL="file:./dev.db"
   JWT_SECRET="replace-with-at-least-32-character-random-secret"
   ```

3. **Run Prisma migrations and generate client**

   ```bash
   npx prisma migrate dev
   ```

4. **Seed demo data**

   ```bash
   npm run seed
   ```

5. **Start the development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build Check

```bash
npm run typecheck
npm run lint
npm run build
npm run start
```

## Demo Login

After running `npm run seed`, sign in at `/login` with:

- **Email**: `demo@example.com`
- **Password**: `Demo@12345`

## Screenshots

Add captured screenshots under `docs/screenshots/` before your demo:

- **Login & Sign Up** — `docs/screenshots/login.png`
- **Dashboard (KPIs & Deals-by-Stage Chart)** — `docs/screenshots/dashboard.png`
- **Contacts Directory (Search & Pagination)** — `docs/screenshots/contacts.png`
- **Deals Kanban Board (Drag & Drop in INR)** — `docs/screenshots/deals-kanban.png`
- **Tasks & Overdue Highlights** — `docs/screenshots/tasks.png`
