# Flowspace

**Your Personal Workspace.**

Flowspace is a minimal, full-stack personal academic and productivity workspace built with Next.js App Router, TypeScript, Prisma, Neon PostgreSQL, and Better Auth.

---

## Features

- **Dashboard**: Time-based personalized greeting, productivity overview strip (tasks due today, pending tasks, upcoming events, semester progress), Today's Schedule, My Semester overview, **Study Streaks** (current streak, longest streak, Monday–Sunday activity calendar), **Exam Countdown** (upcoming/past exams linked to courses), and Recent Activity.
- **My Tasks**: Create, edit, filter, search, and manage tasks with priorities, categories, due dates, and recurring schedules.
- **Calendar**: Monthly/agenda scheduling with integrated task deadlines and automatic synchronization for Hackathon and Open Source dates.
- **My Semester**: Manage academic semesters, subjects, syllabus units, topics, and completion progress.
- **Courses & Learning Tracker**: Independent learning tracker structured as **Course → Units → Chapters → Subtopics**, featuring:
  - 3 Dashboard-style KPI cards (*Total Chapters*, *Chapters Known*, *Chapters Confident About*).
  - **Raw Text Syllabus Importer** with automatic Unit/Chapter/Subtopic parsing, editable hierarchy preview, reordering, unclassified-line review, and duplicate-safe merge/replace import.
  - Subtopic confidence tracking (*Not Started*, *Know It*, *Confident*).
- **My Notes**: Rich-text note editor powered by TipTap with debounced autosave, search, and subject linking.
- **Resource Library**: Upload, preview, organize, and download study files stored in a private Google Drive folder (`drive.file` scope).
- **Hackathons & Open Source**: Track hackathons, registration deadlines, team/project details, outcomes, and open-source contributions with automatic Calendar syncing.
- **Competitive Coding**: Connect LeetCode and CodeChef profiles alongside a personal Problem Tracker.
- **Settings**: Account profile management, workspace timezone preferences, Google Drive integration, password management, and session sign-out.

---

## Tech Stack

- **Framework**: Next.js 15 (App Router, Turbopack dev)
- **Language**: TypeScript (strict mode)
- **Database & ORM**: Neon PostgreSQL + Prisma 6
- **Authentication**: Better Auth (email/password + cookie session cache)
- **Data Fetching**: TanStack Query v5 + Next.js Server Components
- **Rich Text Editor**: TipTap
- **Styling**: Plain CSS & CSS Modules (Nunito typography, Warm Off-White `#FFFCF8`, Deep Charcoal `#343A35`, Soft Apricot `#F6B58F`, Muted Sage Green `#A3B89D`)
- **Icons**: Lucide React

---

## Getting Started

### 1. Prerequisites
- Node.js 20+
- A [Neon PostgreSQL](https://neon.tech) database
- (Optional) Google Cloud OAuth credentials for Google Drive Resource Library integration

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create a `.env` file in the project root:

```env
DATABASE_URL="postgresql://..."
DIRECT_URL="postgresql://..."

BETTER_AUTH_SECRET="your-random-32-char-secret"
BETTER_AUTH_URL="http://localhost:3000"
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# Optional: Google Drive Resource Library integration
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
GOOGLE_REDIRECT_URI="http://localhost:3000/api/integrations/google-drive/callback"
TOKEN_ENCRYPTION_KEY=""
```

### 4. Database Setup
```bash
npx prisma generate
npx prisma migrate deploy
```

### 5. Run Development Server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server with Turbopack |
| `npm run build` | Build the production bundle |
| `npm run start` | Start the production server |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint checks |

---

## License

Private / Personal Project.
