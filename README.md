# LetsCode

A LeetCode-style automated coding assessment platform where **teachers** can create programming tasks with sample and hidden test cases, and **students** can write, run, and submit code that is automatically compiled, executed, and graded via **Judge0**.

---

## Core Features

### For Teachers
- **Task Management:** Create, edit, publish/unpublish coding problems with Markdown descriptions, difficulty levels, and CPU/memory limits.
- **Multi-Language Support:** Configure allowed programming languages (synced from Judge0) and provide per-language starter code templates.
- **Test Case Management:** Add sample test cases (visible to students for testing) and hidden test cases (used for grading) with custom point weights.
- **Auto-Grading & Gradebook:** View student submissions, per-test-case pass/fail results, execution time/memory metrics, and export grades.

### For Students
- **Interactive Coding Workspace:** Split-pane UI with problem statement, language selector, and a **Monaco Editor** code editor.
- **Run vs. Submit:**
  - **Run:** Test code quickly against sample test cases (or custom input) without affecting grades.
  - **Submit:** Run code asynchronously against all sample and hidden test cases for automated scoring.
- **Submission History:** Track past attempts, statuses (`Accepted`, `Wrong Answer`, `Time Limit Exceeded`, `Compilation Error`, `Runtime Error`), and scores.

---

## Tech Stack

- **Backend:** Laravel (PHP) + Laravel Queues (async grading jobs)
- **Frontend:** React + TypeScript via Inertia.js + Tailwind CSS + Monaco Editor
- **Database:** MySQL (via Laragon)
- **Code Execution Engine:** Local Judge0 Server at `http://172.16.3.21:2358/`

---

## Architecture Overview

```text
[React + Monaco UI]
        │  (Inertia / HTTP)
        ▼
[Laravel Backend API] ──► [MySQL Database]
        │
        │  (Dispatches GradeSubmissionJob)
        ▼
[Laravel Queue Worker] ──► [Judge0 Server: http://172.16.3.21:2358/]
```

1. Student submits code from the browser.
2. Laravel stores the submission (`queued`) and dispatches a background job so HTTP requests never block.
3. The queue worker sends the code and test cases to Judge0, collects execution results, calculates the score, and updates the database.
4. The UI polls for completion and displays the grading breakdown (while keeping hidden test case inputs/outputs concealed from students).

---

## Planned Environment Configuration

Once the Laravel application is scaffolded, configure `.env` with your database and Judge0 settings:

```env
APP_NAME=LetsCode
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=letscode
DB_USERNAME=root
DB_PASSWORD=

QUEUE_CONNECTION=database

JUDGE0_URL=http://172.16.3.21:2358
JUDGE0_TIMEOUT=15

ADMIN_NAME="System Admin"
ADMIN_EMAIL=admin@letscode.test
ADMIN_PASSWORD=change-this-admin-password
```

---

## Getting Started (Laragon)

1. Ensure the MySQL database `letscode` exists and `.env` is configured.
2. Run migrations, sync the `.env` admin account and Judge0 languages, and seed demo data:
   ```sh
   php artisan migrate
   php artisan admin:sync
   php artisan judge0:sync-languages
   php artisan db:seed
   ```
3. Start the queue worker (required for async Judge0 grading) and Vite dev server (or `npm run build` for production):
   ```sh
   php artisan queue:work
   npm run dev
   ```
4. Visit `http://letscode.test` (or `php artisan serve`) and sign in:
   - **Admin:** Configured via `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`
   - **Teacher:** `teacher@letscode.test` (password: `password`)
   - **Student:** `student@letscode.test` (password: `password`)

---

## Roadmap

See [PLAN.md](./PLAN.md) for the complete database schema, Judge0 integration design, security considerations, and phased implementation plan.

See [DEPLOY.md](./DEPLOY.md) for Judge0 server setup (including cgroups v1 configuration) and production deployment instructions.
