# LetsCode — Implementation Plan

This document outlines the architecture, database schema, Judge0 integration strategy, and phased roadmap for building **LetsCode** using **Laravel + Inertia.js (React + TypeScript) + Tailwind CSS + MySQL**, backed by the local Judge0 server at `http://172.16.3.21:2358/`.

---

## 1. System Architecture

- **Web & API Layer (Laravel):** Handles authentication, role-based authorization (`teacher`, `student`, `admin`), task/test-case CRUD, submission creation, and rate limiting.
- **Frontend SPA (Inertia.js + React + TypeScript + Tailwind CSS):** Provides an IDE-like split-pane workspace powered by **Monaco Editor** without requiring a separate REST/JWT auth stack.
- **Async Grading Pipeline (Laravel Queues):** Decouples code execution from web requests. Submissions are processed by queue workers communicating with Judge0 over HTTP.
- **Execution Sandbox (Judge0):** Compiles and executes untrusted student code in isolation at `http://172.16.3.21:2358/`.

---

## 2. Database Schema

### `users`
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | bigint PK | |
| `name` | string | |
| `email` | string (unique) | |
| `password` | string | |
| `role` | enum/string | `teacher`, `student`, `admin` (default: `student`) |
| `timestamps` | | |

### `judge_languages`
Cached from `GET /languages` on Judge0 so tasks and submissions reference consistent language IDs.
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | bigint PK | |
| `judge0_id` | unsigned int (unique) | Judge0 language ID |
| `name` | string | e.g., `Python (3.8.1)`, `C++ (GCC 9.2.0)` |
| `monaco_language` | string (nullable) | Editor syntax mode (`python`, `cpp`, `java`, `javascript`) |
| `is_active` | boolean | Enable/disable languages globally |
| `timestamps` | | |

### `tasks`
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | bigint PK | |
| `teacher_id` | FK -> `users.id` | Creator |
| `title` | string | |
| `slug` | string (unique) | URL-friendly identifier |
| `description` | longText | Markdown problem statement, constraints, examples |
| `difficulty` | enum/string | `easy`, `medium`, `hard` |
| `time_limit_sec` | decimal(5,2) | Default e.g. `2.00` |
| `memory_limit_kb` | unsigned int | Default e.g. `128000` (128 MB) |
| `is_published` | boolean | Draft vs. visible to students |
| `due_at` | timestamp (nullable) | Optional assignment deadline |
| `timestamps` | | |

### `task_languages` (Pivot)
Defines which languages are allowed per task and optional starter code.
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | bigint PK | |
| `task_id` | FK -> `tasks.id` | Cascade delete |
| `judge_language_id` | FK -> `judge_languages.id` | |
| `starter_code` | longText (nullable) | Pre-populated template in Monaco |
| `timestamps` | | Unique `(task_id, judge_language_id)` |

### `test_cases`
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | bigint PK | |
| `task_id` | FK -> `tasks.id` | Cascade delete |
| `stdin` | longText (nullable) | Standard input |
| `expected_output` | longText | Expected stdout |
| `is_sample` | boolean | `true` = visible to students; `false` = hidden grading case |
| `points` | unsigned int | Weight for weighted grading (default `1`) |
| `sort_order` | unsigned int | Display/execution order |
| `timestamps` | | |

### `submissions`
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | bigint PK | |
| `task_id` | FK -> `tasks.id` | |
| `user_id` | FK -> `users.id` | Student |
| `judge_language_id` | FK -> `judge_languages.id` | |
| `source_code` | longText | Submitted program |
| `mode` | enum/string | `run` (sample/custom) or `submit` (full grade) |
| `status` | enum/string | `queued`, `running`, `graded`, `system_error` |
| `verdict` | string (nullable) | Overall summary (`Accepted`, `Partial`, `Wrong Answer`, `Compilation Error`, etc.) |
| `score` | unsigned int | Earned points |
| `max_score` | unsigned int | Total possible points at time of submission |
| `passed_count` | unsigned int | Number of passed test cases |
| `total_count` | unsigned int | Total test cases evaluated |
| `max_time_ms` | unsigned int (nullable) | Peak runtime across test cases |
| `max_memory_kb` | unsigned int (nullable) | Peak memory across test cases |
| `submitted_at` | timestamp | |
| `graded_at` | timestamp (nullable) | |
| `timestamps` | | Index `(task_id, user_id, created_at)` |

### `submission_results`
| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | bigint PK | |
| `submission_id` | FK -> `submissions.id` | Cascade delete |
| `test_case_id` | FK -> `test_cases.id` | Nullable if custom stdin run |
| `judge0_token` | string (nullable) | Token returned by Judge0 |
| `judge0_status_id` | unsigned int (nullable) | Judge0 status code (`3` = Accepted, `4` = Wrong Answer, etc.) |
| `status_description` | string (nullable) | Human-readable Judge0 status |
| `stdout` | longText (nullable) | Captured output |
| `stderr` | longText (nullable) | Runtime stderr |
| `compile_output` | longText (nullable) | Compiler diagnostics |
| `time_sec` | decimal(8,4) (nullable) | Execution time |
| `memory_kb` | unsigned int (nullable) | Peak memory |
| `passed` | boolean | |
| `timestamps` | | |

---

## 3. Judge0 Integration Design

### Configuration (`config/judge0.php`)
- `url`: `env('JUDGE0_URL', 'http://172.16.3.21:2358')`
- `timeout`: `env('JUDGE0_TIMEOUT', 15)`
- `poll_interval_ms`: `500`
- `max_poll_attempts`: `40`

### `App\Services\Judge0Service`
1. **`getLanguages()`**: Calls `GET /languages` and syncs into `judge_languages` via an Artisan command (`php artisan judge0:sync-languages`).
2. **`createSubmission(...)`**:
   - Calls `POST /submissions?base64_encoded=true&wait=false` (using Base64 encoding prevents newline/UTF-8 escaping bugs).
   - Payload includes `source_code`, `language_id`, `stdin`, `expected_output`, `cpu_time_limit`, `memory_limit`.
   - Use `/submissions/batch` if supported and verified on the local Judge0 instance; otherwise submit per test case and collect tokens.
3. **`getSubmission(string $token)`** / **`getBatch(array $tokens)`**:
   - Calls `GET /submissions/{token}?base64_encoded=true` (or batch endpoint) and decodes `stdout`, `stderr`, `compile_output`, and `message`.

### Async Grading Job (`App\Jobs\GradeSubmissionJob`)
1. Marks `submission.status = 'running'`.
2. Loads the target test cases:
   - `mode = 'run'`: Only `is_sample = true` test cases (or single custom input run without grading).
   - `mode = 'submit'`: All test cases for the task.
3. Dispatches test cases to Judge0 and records `judge0_token` on each `submission_results` row.
4. Polls Judge0 until all tokens exit `In Queue` (status `1`) and `Processing` (status `2`), with bounded backoff and timeout handling.
5. Marks `passed = (judge0_status_id === 3)`.
   - *Note:* If a **Compilation Error** (status `6`) occurs on the first case or overall, short-circuit remaining cases if desired and save `compile_output`.
6. Computes `score`, `passed_count`, `verdict`, `max_time_ms`, `max_memory_kb`, sets `status = 'graded'`, and stamps `graded_at`.
7. On network/Judge0 outage, marks `status = 'system_error'` (or retries with queue backoff) so students aren't falsely given `0` without explanation.

---

## 4. Security, Permissions & Edge Cases

- **Authorization (`Policies`):**
  - Only `teacher` / `admin` can create/edit/delete tasks and test cases.
  - Teachers can view all submissions for their tasks; students can only view published tasks and their **own** submissions.
- **Hidden Test Case Protection (Critical):**
  - API responses and Inertia props for students must **never** include `stdin`, `expected_output`, or `stdout` for test cases where `is_sample === false`.
  - For hidden cases, return only: `test_case_number`, `passed`, `status_description`, `time_sec`, `memory_kb`, and `points`.
- **Rate Limiting:**
  - Throttle `POST /tasks/{task}/run` and `POST /tasks/{task}/submit` (e.g., max 10 requests/minute per user) to protect the Judge0 server from spam or accidental infinite-submit loops.
- **Whitespace & Line-Ending Normalization:**
  - Normalize `\r\n` -> `\n` when teachers save `stdin` / `expected_output` from Windows browsers so Linux containers inside Judge0 don't fail due to CRLF mismatches.
- **Due Dates & Grading Policy:**
  - Track the student's **best score** per task (or latest score, configurable) while keeping full submission history.

---

## 5. UI / Pages Plan

### Shared / Auth
- Login, Registration (with role assignment or teacher invite/admin approval), Profile.

### Teacher Workspace (`/teacher/...`)
- **Dashboard:** Overview of tasks, total submissions, recent activity.
- **Task Builder (`/teacher/tasks/create`, `/teacher/tasks/{task}/edit`):**
  - Title, difficulty, time/memory limits, publish toggle, due date.
  - Markdown editor with live preview.
  - Allowed languages checklist + Monaco starter code editor per language.
- **Test Case Manager:**
  - Add/edit/reorder sample & hidden test cases with point weights.
  - Bulk import `.in` / `.out` pairs (Phase 2).
- **Task Submissions & Gradebook (`/teacher/tasks/{task}/submissions`):**
  - Student roster showing status, best score, attempt count, and inspection of student source code + test case outputs.
  - CSV grade export.

### Student Workspace (`/tasks/...`)
- **Problem List (`/tasks`):** Search/filter by difficulty and completion status (`Solved`, `Attempted`, `Todo`).
- **Coding Workspace (`/tasks/{slug}`):**
  - **Left Pane:** Problem description (Markdown + syntax-highlighted examples), constraints, and "Submissions" history tab.
  - **Right Pane (Top):** Language dropdown, Reset to starter code button, **Monaco Editor**.
  - **Right Pane (Bottom):** Sample Test Cases / Custom Input / Result Console showing pass/fail badges, diff on sample cases, compiler errors, time, and memory.
  - **Action Bar:** `Run` (sample/custom) and `Submit` (full grade) buttons with live polling state.

---

## 6. Phased Implementation Roadmap

### Phase 0: Environment Verification & Scaffolding
- [ ] Verify local PHP, Composer, Node.js/npm, and MySQL in Laragon.
- [ ] Verify connectivity and capabilities of Judge0 at `http://172.16.3.21:2358/` (`/about`, `/languages`, `/submissions`).
- [ ] Initialize Laravel project with Breeze/Jetstream + Inertia (React + TypeScript) + Tailwind CSS.
- [ ] Install frontend packages: `@monaco-editor/react`, `react-markdown`, `lucide-react` (or similar icons).

### Phase 1: Auth, Roles & Core Schema
- [ ] Add `role` column to `users` + middleware/gates (`EnsureTeacher`) + seeders (demo teacher & student accounts).
- [ ] Create migrations and Eloquent models for `judge_languages`, `tasks`, `task_languages`, `test_cases`, `submissions`, `submission_results`.
- [ ] Define Laravel Policies (`TaskPolicy`, `SubmissionPolicy`).

### Phase 2: Judge0 Service & Language Sync
- [ ] Implement `Judge0Service` with Base64 encoding/decoding and clean error handling.
- [ ] Build `php artisan judge0:sync-languages` command and map Judge0 languages to Monaco editor language identifiers.
- [ ] Write unit tests mocking Judge0 HTTP responses (`Http::fake()`).

### Phase 3: Teacher Task & Test Case Management
- [ ] Build Teacher Task CRUD controllers + Inertia pages (Markdown description, language selection, starter code).
- [ ] Build Test Case CRUD (sample vs. hidden, point weights, CRLF normalization).
- [ ] Add "Test Task Solution" button so teachers can verify their own reference solution passes all test cases before publishing.

### Phase 4: Student Workspace & Auto-Grading
- [ ] Build Student Problem List & Split-Pane Problem Workspace with Monaco Editor.
- [ ] Implement `Run` (sample cases / custom stdin) and `Submit` (full grading) endpoints with rate limiting.
- [ ] Implement `GradeSubmissionJob` and frontend polling for live grading updates.
- [ ] Enforce hidden test case redaction in API/Inertia responses.

### Phase 5: Gradebook, Hardening & QA
- [ ] Build Teacher Submissions Inspector & Gradebook CSV export.
- [ ] Add bulk `.in`/`.out` test case upload for teachers.
- [ ] Run Feature tests (auth, hidden test case redaction, grading math, rate limiting) and end-to-end tests against the live local Judge0 instance.
- [ ] Add queue worker supervisor/runbook instructions for production/local deployment.
