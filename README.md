# School Management Dashboard: CSC456 Project 2

A full-stack, server-rendered web app built with **Node.js, Express, MongoDB/Mongoose and EJS**.
It follows the **MVC** pattern. Authentication uses **bcrypt + JWT**, and access is controlled by **roles**.
It deploys to **Render + MongoDB Atlas** through a **GitHub Actions** CI/CD pipeline.

## Domain & data model

| Entity  | Fields (validated by Mongoose)                                             |
|---------|----------------------------------------------------------------------------|
| Teacher | name*, email* (unique, format), department, hireDate                       |
| Course  | code* (unique, e.g. `CSC456`), title*, credits* (1–6), teacher* (ref)      |
| Student | firstName*, lastName*, email* (unique, format), major, year (1–5), courses |
| User    | name*, email* (unique), password* (bcrypt hash, min 8), role (enum)        |

* **One-to-many:** one **Teacher** has many **Courses**. Each course stores `teacher: ObjectId`.
  `Teacher.courses` is a virtual populate.
* **Many-to-many:** **Students ↔ Courses**. `Student.courses` is an array of ObjectIds, so it's the single
  source of truth. `Course.students` is a virtual populate.
* Integrity rules:
  * A teacher who still has courses can't be deleted.
  * Deleting a course `$pull`s it from every student.
  * Enrolling uses `$addToSet`, so there are no duplicates.

## Features

* **Dashboard:** key figures, seats-by-course bars, a majors donut, students per year, the list of
  unenrolled students and a recent-activity feed. The charts are server-rendered SVG/CSS and need no chart library.
* **Activity log (audit trail):** every create, update, delete, enrollment and role change is recorded
  with who did it and when (`Activity` model, `/activity` page with filters).
* **Command palette:** press <kbd>⌘K</kbd> / <kbd>Ctrl K</kbd> to search students, courses and teachers
  (backed by the JSON endpoint `/search`) or to run commands.
  * Shortcuts: <kbd>G</kbd> then <kbd>D</kbd>/<kbd>T</kbd>/<kbd>C</kbd>/<kbd>S</kbd> jumps to a page.
  * <kbd>/</kbd> focuses the search box and <kbd>N</kbd> opens the "new record" form.
* **List pages:** search (multi-word), filters, column sorting, pagination and **CSV export**.
* **Course capacity:** enrollment is refused once a course is full. Capacity can't be set below the
  current enrollment.
* **Enrollment picker:** shows a running credit total and warns above 18 credits.
* **Account page:** change your name, email or password. The current password is verified first.
* **Users page:** includes a permission matrix. Role changes save automatically.
* **Look:** a university-portal layout (navy header, tab navigation, bordered tables) with a light/dark
  toggle that follows the OS setting by default.
* **Feedback:** dismissible status notices and a confirmation dialog before deletes.
* **Login page:** one-click demo logins.
  Demo logins are on by default locally; set `DEMO_LOGINS=true` to enable them on Render.

## Roles & permissions (`src/config/roles.js`)

| Permission                     | viewer | staff | admin |
|--------------------------------|:------:|:-----:|:-----:|
| View lists & details           |   ✔    |   ✔   |   ✔   |
| Create / update records        |        |   ✔   |   ✔   |
| Manage enrollments             |        |   ✔   |   ✔   |
| Delete records                 |        |       |   ✔   |
| Manage users (roles, delete)   |        |       |   ✔   |

New registrations always get the `viewer` role. The role field from the form is ignored.
The **first** account ever registered becomes `admin`, so a fresh deployment can be administered.

## Security

* **bcrypt** (12 salt rounds) hashes passwords in a Mongoose `pre('save')` hook. The password field has
  `select: false`, so queries never return it unless asked for.
* A **JWT** (`HS256`, signed with `JWT_SECRET`, expires in 1 day) is stored in an **httpOnly, sameSite=lax**
  cookie. The cookie is also `secure` in production.
  * JavaScript can't read the token, which protects against XSS.
  * The cookie isn't sent on cross-site form posts, which protects against CSRF.
* On every request, `loadUser` verifies the token and **re-loads the user from the DB**. A role change or a
  deleted account therefore takes effect immediately.
* `requireAuth` protects every route. `permit('<permission>')` restricts each route by role and returns **403**
  otherwise.
* Login and register are rate-limited to 10 failed attempts per 15 minutes. A wrong email and a wrong password
  get the same error message.
* `helmet` sets secure headers and a Content-Security-Policy.
* Secrets live in `.env`, which is git-ignored. On Render they're set as environment variables.

## Project structure (MVC)

```
src/
  config/       env.js (loads .env), db.js (Mongoose connection), roles.js (RBAC)
  models/       User, Teacher, Course, Student (Mongoose schemas = M)
  views/        EJS templates (= V)
    partials/   header, footer, flash, fieldError, deleteButton (reusable)
    auth/  teachers/  courses/  students/  users/   (index, show, new, edit + relationship views)
  controllers/  auth, dashboard, teacher, course, student, user (= C)
  routes/       URL -> middleware -> controller mapping
  middleware/   auth.js (JWT + roles), flash.js, errorHandler.js
  app.js        Express setup      server.js   DB connect + listen      seed.js   sample data
public/         css/style.css, js/app.js (delete confirmation)
test/           smoke tests run by CI
.github/workflows/deploy.yml   CI/CD pipeline
```

Relationship-management views:
* `students/enroll.ejs` sets a student's courses with checkboxes (`PUT /students/:id/enroll`).
* `courses/roster.ejs` adds or removes students on a course (`POST` / `DELETE /courses/:id/roster`).
* The course form's teacher dropdown sets the one-to-many link.

## Run locally

```bash
npm install
cp .env.example .env      # then set JWT_SECRET (and MONGO_URI if needed)
npm run seed              # sample data + demo users
npm run dev               # http://localhost:3000
npm test
```

Demo accounts created by the seed: `admin@school.edu / Admin123!`, `staff@school.edu / Staff123!`,
`viewer@school.edu / Viewer123!`.

## Deployment

### 1. MongoDB Atlas
1. Create a free M0 cluster.
2. **Database Access:** add a database user with a password.
3. **Network Access:** allow `0.0.0.0/0`, because Render's IPs aren't fixed.
4. Copy the connection string and add the database name, e.g.
   `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/school_dashboard?retryWrites=true&w=majority`
5. Optional: seed Atlas by temporarily setting that URI in your local `.env` and running `npm run seed`.

### 2. GitHub
```bash
git init && git add . && git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<you>/school-dashboard.git
git push -u origin main
```
The repo must be **public** for the submission.

### 3. Render
1. **New → Web Service**, then connect the GitHub repo.
2. Use these settings:
   * Runtime **Node**
   * Build command `npm install`
   * Start command `npm start`
   * Health check path `/health`
3. Under **Environment**, add:
   * `MONGO_URI` (the Atlas URI)
   * `JWT_SECRET` (a long random string)
   * `NODE_ENV=production`
   * `JWT_EXPIRES_IN=1d`
4. Go to **Settings → Build & Deploy**. Set **Auto-Deploy = Off** so that GitHub Actions does the deploying.
   Then copy the **Deploy Hook** URL.

### 4. CI/CD (GitHub Actions)
1. In the GitHub repo, go to **Settings → Secrets and variables → Actions → New repository secret**.
   Name it `RENDER_DEPLOY_HOOK_URL` and paste the hook URL as its value.
2. On every push to `main`, `.github/workflows/deploy.yml`:
   1. installs the dependencies and runs `npm test` (**CI**),
   2. then, only if the tests pass, `curl`s the deploy hook, and Render rebuilds and redeploys (**CD**).

**Demo for the oral evaluation:**
1. Edit something visible in VS Code, e.g. the heading text in `src/views/dashboard.ejs`.
2. Run `git commit -am "Change heading"` and `git push`.
3. In GitHub's **Actions** tab, watch the workflow run.
4. In Render's **Events** tab, watch the deploy.
5. Refresh the live site.
