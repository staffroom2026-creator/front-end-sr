# StaffRoom PHP API Documentation

**Version:** 1.0.0  
**Base URL:** `https://api.staffroomng.com/api`  
**Health Check URL:** `https://api.staffroomng.com/health`  
**Architecture:** Custom PHP MVC Framework with MySQL, PDO, and JWT Authentication  

---

## 1. Project Overview
StaffRoom is a premier teaching job marketplace API built on a clean, custom PHP MVC architecture (`Controller`, `Model`, `Database`, and `ResponseHelper`). The platform connects teaching professionals with schools through secure, role-based workflows:
- **Teachers (`role: teacher`)**: Create personal profiles, upload CVs (`pdf`, `doc`, `docx`), browse and search teaching vacancies, bookmark/save jobs, and submit applications with customized cover letters.
- **Schools (`role: school`)**: Create institutional profiles, upload logos (`jpg`, `png`, `webp`), publish and manage job listings, review teacher applications, and update hiring statuses.
- **Administrators (`role: admin`)**: Oversee platform activity, view global operational statistics, and process school verification requests to maintain trust across the marketplace.

### Key Architectural & Security Rules:
- **String User Identifiers (`user_id`)**: The platform strictly uses `user_id` (e.g., `USR-2026-000001`) as the primary public and database identifier across all entities. Auto-increment integer `id` keys (`users.id`) are never exposed or relied upon in business logic or API responses.
- **6-Digit Email Verification Code**: When a user registers, a secure 6-digit verification code is generated, hashed with bcrypt (`password_hash`), stored in the database with a 10-minute expiration, and sent to the recipient's email address via PHPMailer (`SMTP/SSL`). Users enter this code on the frontend (`POST /auth/verify-email`) before login is permitted.
- **Zero Password Exposure**: Passwords, hashed verification codes, and internal auto-increment IDs are excluded (`unset`) from all user object representations across all endpoints.
- **Stateless JWT Authentication**: Authenticated sessions rely on JSON Web Tokens (`JWT`) signed securely with `HMAC-SHA256` and expire according to `JWT_EXPIRES_IN` (the example configuration is 30 days).

### Demo Database Accounts

The supplied SQL dump includes verified demo accounts for immediate testing:

| Role | Email | Password |
|---|---|---|
| Teacher | `teacher@staffroom.test` | `TeacherPass123!` |
| School | `school@staffroom.test` | `SchoolPass123!` |
| Admin | `admin@staffroom.test` | `AdminPass123!` |

These credentials are for local/development testing only and must not be used in production.

---

## 2. Authentication Guide
Protected endpoints require an active, valid JSON Web Token (`JWT`) passed in the `Authorization` HTTP header using the `Bearer` schema:

```http
Authorization: Bearer <your_jwt_token_here>
```

### JWT Payload Structure
Upon successful login (or verification), the generated JWT payload adheres strictly to the following schema:
```json
{
  "user_id": "USR-2026-000001",
  "email": "jane@staffroom.ng",
  "role": "teacher",
  "exp": 1783640000
}
```

---

## 3. Standard Response Format
The API maintains a strict, unified JSON structure (`application/json`) across every response.

### Success Response Structure
```json
{
  "success": true,
  "message": "Request successful",
  "data": {
    "key": "value"
  }
}
```

### Error Response Structure
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": {
    "email": "Invalid email format",
    "password": "password must be at least 6 characters"
  }
}
```

---

## 4. Status Codes
The API returns exact HTTP status codes corresponding to operational outcomes:
- **`200 OK`**: The request succeeded, and data/confirmation is returned.
- **`201 Created`**: A resource (User, Job, Application) was successfully created.
- **`204 No Content`**: Resource successfully processed or deleted with no response body.
- **`400 Validation Error`**: Malformed request or validation failure (e.g., missing fields, invalid code).
- **`401 Unauthenticated`**: Missing, invalid, or expired JWT token, or incorrect login credentials.
- **`403 Unauthorized`**: Insufficient permissions (e.g., teacher attempting to post a job) or unverified email address.
- **`404 Not Found`**: The requested resource (Job, Profile, Application) does not exist.
- **`409 Conflict`**: Duplicate resource (e.g., email already registered, application already submitted).
- **`500 Server Error`**: Internal database or server processing error.

---

## 5. Auth Endpoints

## Public Contact Endpoint

### `POST /contact`

Submits a message to Staffroom support. This endpoint is public and does not require a JWT.

**Request body:**

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "subject": "general",
  "message": "Tell us how we can help."
}
```

All four fields are required strings. `name` and `subject` may contain up to 255 characters, `email` must be a valid email address, and `message` may contain up to 5000 characters. Unknown fields, non-string values, malformed JSON, and oversized values return HTTP `400` with the standard validation error response.

**Success response (`201 Created`):**

```json
{
  "success": true,
  "message": "Your message has been sent successfully.",
  "data": {
    "contact_id": "CNT-..."
  }
}
```

Submissions are stored in `contact_submissions` with status `new`. The support notification recipient defaults to `info@staffroomng.com` and can be changed with the `CONTACT_SUPPORT_EMAIL` environment variable. Apply `database/migrations/2026_09_13_contact_submissions.sql` before enabling the endpoint.

## Internal Admin Dashboard API

Internal admin endpoints use the existing JWT bearer authentication and require the authenticated account role `police`. Teachers, schools, regular `admin` accounts, missing tokens, and expired tokens are rejected with `401` or `403`. The JWT contains `user_id`, `email`, `role`, and `exp`.

The separate internal `admin_role` controls permissions: `Super Admin`, `Operations Admin`, `Verification Admin`, and `Support Admin`. Permissions are enforced server-side for `users`, `schools`, `jobs`, `applications`, `verification`, `reports`, `admins`, and `settings`; insufficient permissions return `403`.

### Endpoints

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/internal-admin/overview` | users.view |
| GET | `/internal-admin/jobs`, `/internal-admin/jobs/{job_id}` | jobs.view |
| PATCH | `/internal-admin/jobs/{job_id}/status` | jobs.approve |
| GET | `/internal-admin/schools`, `/internal-admin/schools/{school_id}` | schools.view |
| PATCH | `/internal-admin/schools/{school_id}/status` | schools.edit |
| GET | `/internal-admin/teachers`, `/internal-admin/teachers/{user_id}` | users.view |
| GET | `/internal-admin/teachers/{user_id}/applications` | applications.view |
| PATCH | `/internal-admin/teachers/{user_id}/status` | users.edit |
| GET | `/internal-admin/admins`, `/internal-admin/admins/invitations` | admins.view |
| POST | `/internal-admin/admins/invitations` | admins.create |
| POST | `/internal-admin/admins/invitations/{id}/resend` or `/revoke` | admins.create/edit |
| PATCH | `/internal-admin/admins/{id}/status` or `/role` | admins.edit |
| GET/PATCH | `/internal-admin/reports`, `/internal-admin/reports/{id}` | reports.view/edit |
| GET/PATCH | `/internal-admin/notifications`, `/internal-admin/notifications/{id}/read` | users.view/edit |
| GET/PATCH | `/internal-admin/settings` | settings.view/edit |
| GET | `/internal-admin/audit-log` | reports.view |

Job moderation accepts `published`, `rejected`, or `changes_requested` and requires `internal_note`. Only `pending_review`, `changes_requested`, or legacy `draft` jobs can transition. School and teacher status actions require a `reason`; school statuses are `active` and `suspended`, and teacher statuses are `active` and `suspended`.

List responses contain the resource collection and the standard pagination object: `current_page`, `per_page`, `total`, `last_page`, and `has_more`. Internal admin invitations are pending for 72 hours, store only a SHA-256 token hash, and are accepted through public `POST /internal-admin/invitations/accept`. The raw token is never returned by authenticated API responses.

Sensitive moderation, status, invitation, settings, and role actions create immutable audit records. Internal review notes are not returned to school or teacher endpoints. Apply `database/migrations/2026_09_16_internal_admin_dashboard.sql` before using this API.

### `POST /auth/register`
Registers a new public user with a public role of `teacher` or `school`. Admin registration is rejected.
- **Method:** `POST`
- **URL:** `https://api.staffroomng.com/api/auth/register`
- **Authentication Requirement:** No (Public)
- **Allowed Public Roles:** `teacher`, `school`

#### Request Body (`application/json`)
```json
{
  "full_name": "Jane Teacher",
  "email": "jane@staffroom.ng",
  "phone": "08000000000",
  "password": "password123",
  "role": "teacher"
}
```

#### Sample Success Response (`201 Created`)
```json
{
  "success": true,
  "message": "Registration successful. Please check your email for the 6-digit verification code.",
  "data": {
    "user": {
      "user_id": "USR-2026-000001",
      "full_name": "Jane Teacher",
      "email": "jane@staffroom.ng",
      "email_verified": false,
      "phone": "08000000000",
      "role": "teacher",
      "status": "pending",
      "created_at": "2026-07-10 00:00:00",
      "updated_at": "2026-07-10 00:00:00"
    },
    "email_verified": false
  }
}
```

#### Sample Error Response — Invalid Admin Role (`400 Validation Error`)
```json
{
  "success": false,
  "message": "Invalid account type selected."
}
```

#### Sample Error Response — Missing Role (`400 Validation Error`)
```json
{
  "success": false,
  "message": "role is required"
}
```

---

### `POST /auth/login`
Authenticates a user and issues a JWT token if their email is verified.
- **Method:** `POST`
- **URL:** `https://api.staffroomng.com/api/auth/login`
- **Authentication Requirement:** No (Public)
- **Allowed Role:** Any

#### Request Body (`application/json`)
```json
{
  "email": "jane@staffroom.ng",
  "password": "password123"
}
```

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "user_id": "USR-2026-000001",
      "full_name": "Jane Teacher",
      "email": "jane@staffroom.ng",
      "email_verified": true,
      "phone": "08000000000",
      "role": "teacher",
      "status": "active",
      "created_at": "2026-07-10 00:00:00",
      "updated_at": "2026-07-10 00:00:00"
    },
    "token": "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJ1c2VyX2lkIjoiVVNSLTIwMjYtMDAwMDAxIiwiZW1haWwiOiJqYW5lQHN0YWZmcm9vbS5uZyIsInJvbGUiOiJ0ZWFjaGVyIiwiZXhwIjoxNzgzNjQwMDAwfQ.signature..."
  }
}
```

#### Sample Error Response — Unverified Email (`403 Unauthorized`)
```json
{
  "success": false,
  "message": "Please verify your email before logging in."
}
```

#### Sample Error Response — Unverified Email (`403 Unauthorized`)
```json
{
  "success": false,
  "message": "Please verify your email before logging in."
}
```

#### Sample Error Response — Deleted Account (`403 Unauthorized`)
```json
{
  "success": false,
  "message": "This account has been deleted."
}
```

#### Sample Error Response — Invalid Credentials (`401 Unauthenticated`)
```json
{
  "success": false,
  "message": "Invalid email or password"
}
```

---

### Password Reset Flow

1. `POST /auth/forgot-password` with `{ "email": "teacher@example.com" }`. The API verifies the active account and emails a six-digit OTP. The OTP expires after ten minutes and is stored hashed.
2. `POST /auth/verify-reset-otp` with `{ "email": "teacher@example.com", "otp": "123456" }`. A short-lived `refresh_token` with `purpose: password_reset` is returned after successful OTP validation.
3. `POST /auth/reset-password` with `{ "refresh_token": "...", "new_password": "NewPassword123", "confirm_password": "NewPassword123" }`. The API validates the refresh token, changes the password, and invalidates the OTP.

The reset refresh token is not a normal authenticated access token and cannot be used to access protected API resources. Passwords require at least eight characters, one letter, and one number.

---

### `POST /auth/verify-email`
Verifies a user's email address by validating the submitted 6-digit code against the hashed code stored in the database.
- **Method:** `POST`
- **URL:** `https://api.staffroomng.com/api/auth/verify-email`
- **Authentication Requirement:** No (Public)
- **Allowed Role:** Any

#### Request Body (`application/json`)
```json
{
  "email": "jane@staffroom.ng",
  "code": "123456"
}
```

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Email verified successfully",
  "data": {
    "user_id": "USR-2026-000001",
    "email_verified": true
  }
}
```

#### Sample Error Response — Expired Code (`400 Validation Error`)
```json
{
  "success": false,
  "message": "Verification code has expired. Please request a new code."
}
```

---

### `POST /auth/resend-verification`
Generates a fresh 6-digit verification code, hashes it, saves it to the database with a new 10-minute expiry, and sends it via PHPMailer.
- **Method:** `POST`
- **URL:** `https://api.staffroomng.com/api/auth/resend-verification`
- **Authentication Requirement:** No (Public)
- **Allowed Role:** Any

### `DELETE /auth/delete-account`
Deletes the currently authenticated user's account using a soft delete.
- **Method:** `DELETE`
- **URL:** `https://api.staffroomng.com/api/auth/delete-account`
- **Authentication Requirement:** Bearer token required
- **Optional Body:**
```json
{
  "password": "user_password"
}
```
- **Success Response:**
```json
{
  "success": true,
  "message": "Account deleted successfully."
}
```
- **Incorrect Password Response:**
```json
{
  "success": false,
  "message": "Incorrect password."
}
```

#### Request Body (`application/json`)
```json
{
  "email": "jane@staffroom.ng"
}
```

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "A new 6-digit verification code has been sent to your email address.",
  "data": []
}
```

#### Sample Error Response (`400 Validation Error`)
```json
{
  "success": false,
  "message": "A valid email address is required"
}
```

---

## 6. Jobs Endpoints

### `GET /jobs`
Retrieves open job vacancies. Teachers can view all open jobs; schools can view only their own open jobs. Supports optional query filters by `subject` and `state`.
- **Method:** `GET`
- **URL:** `https://api.staffroomng.com/api/jobs?subject=Mathematics&state=Lagos`
- **Authentication Requirement:** Yes (`Authorization: Bearer <token>`)
- **Allowed Role:** `teacher` or `school`

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Jobs retrieved successfully",
  "data": {
    "jobs": [
      {
        "job_id": "JOB-2026-001",
        "school_id": "USR-2026-000002",
        "title": "Math Teacher",
        "description": "Looking for a qualified mathematics teacher for senior secondary school.",
        "role_type": "Mathematics Teacher",
        "employment_type": "full-time",
        "salary_range": "100k-150k",
        "location": "Lagos",
        "requirements": "BSc Mathematics with at least 3 years teaching experience.",
        "status": "open",
        "created_at": "2026-07-10 00:10:00",
        "updated_at": "2026-07-10 00:10:00",
        "school_name": "Bright Future Academy",
        "school_logo": "https://api.staffroomng.com/uploads/logos/bright_future.png"
      }
    ],
    "pagination": {
      "current_page": 1,
      "per_page": 20,
      "total_items": 1,
      "total_pages": 1
    }
  }
}
```

#### Sample Error Response (`500 Server Error`)
```json
{
  "success": false,
  "message": "Failed to retrieve jobs"
}
```

---

### `GET /jobs/{job_id}`
Retrieves full details for a single job vacancy identified by `job_id`. Teachers can view open jobs from any school; schools can view only jobs they created.
- **Method:** `GET`
- **URL:** `https://api.staffroomng.com/api/jobs/1`
- **Authentication Requirement:** Yes (`Authorization: Bearer <token>`)
- **Allowed Role:** `teacher` or `school`

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Job details retrieved successfully",
  "data": {
    "job": {
      "job_id": "JOB-2026-001",
      "school_id": "USR-2026-000002",
      "title": "Math Teacher",
      "description": "Looking for a qualified mathematics teacher for senior secondary school.",
      "role_type": "Mathematics Teacher",
      "employment_type": "full-time",
      "salary_range": "100k-150k",
      "location": "Lagos",
      "requirements": "BSc Mathematics with at least 3 years teaching experience.",
      "status": "active",
      "created_at": "2026-07-10 00:10:00",
      "updated_at": "2026-07-10 00:10:00"
    }
  }
}
```

#### Sample Error Response (`404 Not Found`)
```json
{
  "success": false,
  "message": "Job not found."
}
```

---

### `POST /jobs`
Creates a job vacancy. Use `status: "draft"` to save it as a draft or `status: "open"` to publish it immediately.
- **Method:** `POST`
- **URL:** `https://api.staffroomng.com/api/jobs`
- **Authentication Requirement:** Yes (`Authorization: Bearer <schoolToken>`)
- **Allowed Role:** `school`

#### Request Body (`application/json`)
```json
{
  "title": "Math Teacher",
  "description": "Looking for a math teacher",
  "role_type": "Mathematics Teacher",
  "employment_type": "full-time",
  "salary_range": "100k-150k",
  "location": "Lagos",
  "requirements": "BSc Mathematics",
  "responsibilities": [
    "Prepare and deliver engaging mathematics lessons",
    "Assess student progress and provide feedback",
    "Participate in departmental meetings"
  ],
  "teaching_level": "SS1 - SS3",
  "required_experience": "5+ years",
  "required_qualification": "B.Ed, TRCN Certification",
  "application_deadline": "2026-10-31",
  "is_featured": false,
  "status": "open"
}
```

#### Sample Success Response (`201 Created`)
```json
{
  "success": true,
  "message": "Job created successfully",
  "data": {
    "job_id": "JOB-2026-001",
    "title": "Math Teacher",
    "status": "open"
  }
}
```

#### Sample Error Response (`403 Unauthorized`)
```json
{
  "success": false,
  "message": "Access denied. School role required."
}
```

---

### `PUT /jobs/{job_id}`
Updates an existing job posting. Only the school that created the job can modify it.
- **Method:** `PUT`
- **URL:** `https://api.staffroomng.com/api/jobs/1`
- **Authentication Requirement:** Yes (`Authorization: Bearer <schoolToken>`)
- **Allowed Role:** `school` (Must be owner of the job)

#### Request Body (`application/json`)
```json
{
  "title": "Senior Math Teacher",
  "description": "Updated job description for senior mathematics teacher.",
  "role_type": "Mathematics Teacher",
  "employment_type": "full-time",
  "salary_range": "150k-200k",
  "location": "Lagos",
  "requirements": "BSc Mathematics with 5 years experience.",
  "responsibilities": [
    "Lead mathematics instruction",
    "Mentor junior teaching staff"
  ]
}
```

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Job updated successfully",
  "data": {
    "job_id": "JOB-2026-001"
  }
}
```

#### Sample Error Response (`403 Unauthorized`)
```json
{
  "success": false,
  "message": "You do not have permission to modify this job."
}
```

### `POST /jobs/{job_id}/publish`
Publishes a draft job. The database status is changed from `draft` to the canonical public status `open`.
- **Method:** `POST`
- **URL:** `https://api.staffroomng.com/api/jobs/JOB-2026-001/publish`
- **Authentication Requirement:** Yes (`Authorization: Bearer <schoolToken>`)
- **Allowed Role:** `school` (Must be the job owner)
- **Request Body:** None

After a successful response, the frontend must replace its local draft record with the returned `job` object and treat `job.status` as `open`. The values `published` and `active` are also normalized to `open` when sent as an update status.

### `POST /applications/{application_id}/reject`
Rejects an application from the school admin dashboard. The school must own the job associated with the application.
- **Method:** `POST`
- **URL:** `https://api.staffroomng.com/api/applications/APPLICATION_ID/reject`
- **Authentication Requirement:** Yes (`Authorization: Bearer <schoolToken>`)
- **Request Body:**

```json
{
  "message": "Thank you for applying. We have decided to proceed with another candidate."
}
```

The `message` field is required. The API stores it as `rejection_message`, changes the application status to `rejected`, creates a teacher notification, and sends the teacher a status update email containing the message.

---

### `DELETE /jobs/{job_id}`
Deletes a job posting and cascades deletion across related applications. Only the school owner can delete.

---

## 7. Current Endpoint Contract Snapshot (Updated for Frontend Integration)

This is the contract the frontend should build against in the current codebase. All endpoints below are the working routes currently registered in `routes/api.php`.

### Public auth endpoints

- `POST /api/auth/register`
- `POST /api/auth/register_sch`
- `POST /api/auth/login`
- `POST /api/auth/forgot-password`
- `POST /api/auth/verify-reset-otp`
- `POST /api/auth/reset-password`
- `POST /api/auth/verify-email`
- `POST /api/auth/resend-verification`

Legacy aliases also exist without the `/api` prefix:

- `POST /auth/register`
- `POST /auth/register_sch`
- `POST /auth/login`
- `POST /auth/forgot-password`
- `POST /auth/verify-reset-otp`
- `POST /auth/reset-password`
- `POST /auth/verify-email`
- `POST /auth/resend-verification`

### Authenticated user and profile endpoints

- `GET /api/profiles/me`
- `PUT /api/profiles/teacher`
- `POST /api/profiles/teacher/education`
- `GET /api/profiles/teacher/education`
- `PUT /api/profiles/teacher/education/{id}`
- `PATCH /api/profiles/teacher/education/{id}`
- `DELETE /api/profiles/teacher/education/{id}`
- `POST /api/profiles/teacher/experience`
- `GET /api/profiles/teacher/experience`
- `PUT /api/profiles/teacher/experience/{id}`
- `PATCH /api/profiles/teacher/experience/{id}`
- `DELETE /api/profiles/teacher/experience/{id}`
- `PUT /api/profiles/school`
- `POST /api/profiles/upload-cv`
- `POST /api/profiles/upload-logo`

### Job and application flow

- `GET /api/jobs`
- `GET /api/jobs/{id}`
- `POST /api/jobs`  (school only)
- `PUT /api/jobs/{id}` (school only)
- `DELETE /api/jobs/{id}` (school only)

- `GET /api/applications/apply/{jobId}`
- `POST /api/applications/apply/{jobId}`
- `GET /api/applications/my-applications` (teacher)
- `GET /api/applications/{id}`
- `GET /api/applications/job/{jobId}` (school)
- `PATCH /api/applications/{id}/status` (school/admin)
- `POST /api/applications/{id}/reject` (school; requires `message`)
- `DELETE /api/applications/{id}` / `PATCH /api/applications/{id}/withdraw` (teacher)

### School and teacher directory features

- `GET /api/teachers`
- `GET /api/teachers/{userId}`
- `POST /api/teachers/{userId}/invite`

- `POST /api/features/saved-jobs/{jobId}`
- `GET /api/features/saved-jobs`
- `DELETE /api/features/saved-jobs/{jobId}`
- `GET /api/features/saved-teachers`
- `POST /api/features/saved-teachers/{teacherId}`
- `DELETE /api/features/saved-teachers/{teacherId}`
- `GET /api/features/job-alerts`
- `PUT /api/features/job-alerts`
- `PATCH /api/features/job-alerts`
- `GET /api/features/notifications`
- `PATCH /api/features/notifications/{id}/read`
- `DELETE /api/features/notifications/{id}`

### Admin endpoints

- `GET /api/admin/stats` (admin)
- `GET /api/admin/verifications` (admin)
- `PATCH /api/admin/verifications/{id}` (admin)

### Important frontend behaviors to honor

1. School signup follows the teacher-style flow.
  - Register first with `POST /api/auth/register_sch`.
  - Verify email via `POST /api/auth/verify-email` using the six-digit code.
  - Login via `POST /api/auth/login`.
  - Check the signed-in user's role and school membership with `GET /api/profiles/me`. A personal account with role `user` stays on `/account` while school access is pending.
  - For a new school account with `onboarding_required: true`, show school setup. Save the profile with `PUT /api/profiles/school` and `setup_completed: true` before opening the dashboard.

2. Teacher application validation is strict.
  - `GET /api/applications/apply/{jobId}` returns `requirements` and `existing_cv_url`.
  - `POST /api/applications/apply/{jobId}` requires a `cover_letter` with at least 30 characters.
  - A CV is required unless an existing CV already exists on the teacher profile.

3. Password reset flow uses OTP then refresh token.
  - `POST /api/auth/forgot-password`
  - `POST /api/auth/verify-reset-otp`
  - `POST /api/auth/reset-password`

4. User profiles are normalized around the `user_id` field, not the DB integer `id`.
  - Always use `user.user_id` from the auth/login/profile responses.

5. Most API responses are wrapped in a common object shape:

```json
{
  "success": true,
  "message": "Request successful",
  "data": { },
  "errors": { }
}
```

The `errors` object is present on validation failures, while successful responses usually also include a top-level alias payload such as `application`, `profile`, or `teacher_profile`.

---

## 8. Frontend Agent Integration Prompt

Use this prompt when giving the frontend implementation task to a separate coding agent:

```
Please integrate the StaffRoom API into the frontend app against the current backend contract in this repository.

Objectives:
- Use the existing endpoints exactly as defined in routes/api.php and this API documentation.
- Treat all protected calls as Bearer-token authenticated requests using the JWT returned from POST /api/auth/login.
- Handle all auth and onboarding flows exactly as implemented by the backend, especially the school onboarding gating.

Core API contract:

Auth:
- POST /api/auth/register
- POST /api/auth/register_sch
- POST /api/auth/login
- POST /api/auth/verify-email
- POST /api/auth/resend-verification
- POST /api/auth/forgot-password
- POST /api/auth/verify-reset-otp
- POST /api/auth/reset-password

Profile:
- GET /api/profiles/me
- GET /api/profiles/teacher/profile-views
- PUT /api/profiles/teacher
- POST /api/profiles/teacher/education
- GET /api/profiles/teacher/education
- PUT /api/profiles/teacher/education/{id}
- PATCH /api/profiles/teacher/education/{id}
- DELETE /api/profiles/teacher/education/{id}
- POST /api/profiles/teacher/experience
- GET /api/profiles/teacher/experience
- PUT /api/profiles/teacher/experience/{id}
- PATCH /api/profiles/teacher/experience/{id}
- DELETE /api/profiles/teacher/experience/{id}
- PUT /api/profiles/school
- POST /api/profiles/upload-cv
- POST /api/profiles/upload-logo

Jobs and applications:
- GET /api/jobs
- GET /api/jobs/{id}
- POST /api/jobs
- PUT /api/jobs/{id}
- DELETE /api/jobs/{id}
- GET /api/applications/apply/{jobId}
- POST /api/applications/apply/{jobId}
- GET /api/applications/my-applications
- GET /api/applications/{id}
- GET /api/applications/job/{jobId}
- PATCH /api/applications/{id}/status

Important behavior to match:
- The backend expects Authorization: Bearer <token>.
- User IDs are exposed as user_id, not numeric id values.
- School login returns: token, setup_completed, onboarding_required.
- If onboarding_required is true, route the user to the onboarding page and only allow full app access after profile setup is complete.
- Teacher application submission requires a cover letter of at least 30 characters and a CV file unless a profile CV already exists.
- Forgot-password flow is: request OTP -> verify OTP -> reset password with refresh_token.
- Success responses follow { success, message, data } and validation errors return { success, message, errors }.

Please implement a clean API service layer, typed request/response handling, and a UX flow that matches the backend contract exactly.

Do not invent new endpoint shapes or response fields. Match the backend names and semantics. When there is ambiguity, prefer the backend contract from this repo over assumptions.

Also ensure the frontend handles these states properly:
- unverified email before login
- school onboarding pending state
- application status updates and notifications
- CV upload and school logo upload
- saved jobs and saved teachers features
- teacher profile-view analytics: use GET /api/profiles/teacher/profile-views for the teacher dashboard card and full school view log
- school teacher-directory profile flow: use GET /api/teachers/{userId} when a school opens a teacher profile; do not send a separate viewer ID because the backend reads the school from the JWT

Profile-view analytics integration:
- Display `data.summary.total_views` in the teacher dashboard profile-view count card.
- Display `data.summary.unique_schools` and `data.summary.last_viewed_at` where the design includes supporting metrics.
- Render `data.views` as the detailed log, showing school name, school logo, location, and `viewed_at`.
- Use `data.pagination` for pagination or a Load More action.
- Do not call a frontend create/log endpoint. A view is recorded automatically when a school successfully requests GET /api/teachers/{userId}.
- Handle an empty `data.views` array with an appropriate empty state.

Please keep the frontend experience consistent with the StaffRoom flow: premium, clear, and role-aware.
```

---

## 9. Implementation Notes for the Frontend

- Use a single centralized API module with all endpoints and response parsing.
- Store the JWT in secure memory or a secure cookie strategy consistent with the app stack.
- On login, read and persist the returned `user`, `token`, `setup_completed`, and `onboarding_required`.
- Use the `user_id` returned from the backend as the canonical stable user identifier in client state.
- For the school signup flow, do not treat the signup as complete until the user verifies email and finishes onboarding.
- For teacher application submission, show validation warnings before submit if the profile CV is missing or the cover letter is too short.

## 10. Form Field Type Contract

The backend accepts the following form types and persists them as follows:

### Job posting

```json
{
  "title": "string",
  "role_type": "string",
  "teaching_level": "string",
  "employment_type": "string",
  "salary_range": "string",
  "location": "string",
  "description": "string",
  "responsibilities": ["string"],
  "required_experience": "string",
  "required_qualification": ["string"],
  "requirements": ["string"],
  "application_deadline": "YYYY-MM-DD",
  "is_featured": true
}
```

`requirements` and `required_qualification` also accept legacy strings. Responses normalize both fields to arrays.

### Teacher profile

Use `PUT /api/profiles/teacher` with JSON. `subjects`, `teaching_levels`, and `skills` are `string[]`; `experience_years` is an integer; `available_from` is a date string; and `education_history` and `teaching_experience` are arrays of objects.

Education records support `degree`, `other_degree`, `institution`, `field_of_study`, `start_year`, `end_year`, `status`, and `class_of_degree`. `status` must be `Completed`, `In Progress`, or `Pending`.

Experience records support `role`, `school`, `location`, `start_date` (`YYYY-MM`), `end_date` (`YYYY-MM` or null), and `description`.

### School signup and membership

Register the administrator through `POST /api/auth/register_sch` with `role: "school"`, `first_name`, `last_name`, `full_name`, `email`, `phone`, `password` and `terms: 1`. Verify the six-digit code and sign in before school setup.

The backend's `godwin-dev` branch matches the registration email against existing schools. One match creates a claim for Staffroom review and leaves the account with role `user` until approval. The reviewed `main` branch lacks this matching step. Use the role and profile returned by `GET /api/profiles/me` to determine access.

Use `PUT /api/profiles/school` with `school_name`, `school_type`, `country`, `state`, `lga` (city), `address`, optional `website` and `setup_completed`. When the account has a separate `school_id`, the school profile can hold its own contact `email` and `phone`. Changes to the login email in `data.user.email` must use the verified account-email flow.

### Proposed school directory and direct claims

Neither reviewed backend branch exposes the following endpoints to school users. When search is unavailable, the UI offers support for existing schools and manual setup for new schools.

- `GET /api/schools?search=Greenfield` returns `data.schools`. Each result includes `school_id`, `school_name`, `country`, `state`, `city` or `lga`, `address` and a boolean `is_claimed`. Only an explicit unclaimed status enables a claim. For claimed schools, return only administrator details approved for display in `claimed_by`, `claimed_at` and `contact_email`. The UI links to support if no contact address is available.
- `POST /api/schools/{schoolId}/claim` submits `administrator_role` for the signed-in account. The server checks ownership and permissions. A successful response includes `data.school` with `setup_completed: true` for the selected school. HTTP 202 or `data.claim_status: "pending"` leaves dashboard access pending. HTTP 409 indicates the school is already claimed.
- New schools use the existing `PUT /api/profiles/school` endpoint. The frontend includes `administrator_role` with the selected title or custom text. The reviewed backend still needs to store this field. The title describes the person's position at the school and does not grant permissions.

### Account and administrator profile

Use `PUT /api/account/profile` for `first_name`, `last_name`, `phone`, and `full_name`. Upload a profile photo using `POST /api/account/profile-photo` with multipart field `profile_photo`. The response returns `user.profile_photo`.

Run these migrations before using the new fields:

- `database/migrations/2026_09_09_profile_field_types.sql`
- `database/migrations/2026_09_09_teacher_form_fields.sql`

- **Method:** `DELETE`
- **URL:** `https://api.staffroomng.com/api/jobs/1`
- **Authentication Requirement:** Yes (`Authorization: Bearer <schoolToken>`)
- **Allowed Role:** `school` (Must be owner of the job)

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Job deleted successfully",
  "data": []
}
```

#### Sample Error Response (`404 Not Found`)
```json
{
  "success": false,
  "message": "Job not found or already deleted."
}
```

---

## 7. Applications Endpoints

### `POST /applications/apply/{job_id}`
Submits a teacher's application for a specific job vacancy (`job_id`). Prevents duplicate submissions (`409 Conflict`).
- **Method:** `POST`
- **URL:** `https://api.staffroomng.com/api/applications/apply/1`
- **Authentication Requirement:** Yes (`Authorization: Bearer <teacherToken>`)
- **Allowed Role:** `teacher`

#### Request Body (`application/json`)
```json
{
  "cover_letter": "I am highly interested in this role."
}
```

#### Sample Success Response (`201 Created`)
```json
{
  "success": true,
  "message": "Application submitted successfully",
  "data": {
    "application_id": "APP-2026-001",
    "job_id": "JOB-2026-001",
    "teacher_id": "USR-2026-000001",
    "status": "pending"
  }
}
```

#### Sample Error Response (`409 Conflict`)
```json
{
  "success": false,
  "message": "You have already applied for this job."
}
```

---

### `GET /applications/my-applications`
Retrieves all applications submitted by the authenticated teacher.
- **Method:** `GET`
- **URL:** `https://api.staffroomng.com/api/applications/my-applications`
- **Authentication Requirement:** Yes (`Authorization: Bearer <teacherToken>`)
- **Allowed Role:** `teacher`

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Applications retrieved successfully",
  "data": {
    "applications": [
      {
        "application_id": "APP-2026-001",
        "job_id": "JOB-2026-001",
        "teacher_id": "USR-2026-000001",
        "cover_letter": "I am highly interested in this role...",
        "status": "shortlisted",
        "created_at": "2026-07-10 00:15:00",
        "job_title": "Math Teacher",
        "school_name": "Bright Future Academy",
        "location": "Lagos",
        "salary_range": "100k-150k"
      }
    ]
  }
}
```

#### Sample Error Response (`401 Unauthenticated`)
```json
{
  "success": false,
  "message": "Invalid or expired token"
}
```

---

### `GET /applications/job/{job_id}`
Retrieves all teacher applications submitted for a specific job vacancy owned by the authenticated school.
- **Method:** `GET`
- **URL:** `https://api.staffroomng.com/api/applications/job/1`
- **Authentication Requirement:** Yes (`Authorization: Bearer <schoolToken>`)
- **Allowed Role:** `school` (Must own the job)

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Applications retrieved successfully",
  "data": {
    "applications": [
      {
        "application_id": "APP-2026-001",
        "job_id": "JOB-2026-001",
        "teacher_id": "USR-2026-000001",
        "cover_letter": "I am highly interested in this role...",
        "status": "pending",
        "created_at": "2026-07-10 00:15:00",
        "teacher_name": "Jane Teacher",
        "teacher_email": "jane@staffroom.ng",
        "teacher_phone": "08000000000",
        "cv_url": "https://api.staffroomng.com/uploads/cvs/jane_cv.pdf"
      }
    ]
  }
}
```

#### Sample Error Response (`403 Unauthorized`)
```json
{
  "success": false,
  "message": "You do not have permission to view applications for this job."
}
```

---

### `PATCH /applications/{application_id}/status`
Updates the recruitment workflow status of an application.
- **Method:** `PATCH`
- **URL:** `https://api.staffroomng.com/api/applications/1/status`
- **Authentication Requirement:** Yes (`Authorization: Bearer <schoolToken>`)
- **Allowed Role:** `school` (Must own the job associated with the application)
- **Allowed Statuses:** `pending`, `reviewed`, `shortlisted`, `rejected`, `hired`

#### Request Body (`application/json`)
```json
{
  "status": "shortlisted"
}
```

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Application status updated successfully",
  "data": {
    "application_id": "APP-2026-001",
    "status": "shortlisted"
  }
}
```

#### Sample Error Response (`400 Validation Error`)
```json
{
  "success": false,
  "message": "Invalid status specified. Must be one of: pending, reviewed, shortlisted, rejected, hired"
}
```

---

## 8. Profile Endpoints

### `GET /profiles/me`
Retrieves the combined user account details and role-specific profile (`teacher_profiles` or `school_profiles`) for the currently authenticated user.
- **Method:** `GET`
- **URL:** `https://api.staffroomng.com/api/profiles/me`
- **Authentication Requirement:** Yes (`Authorization: Bearer <token>`)
- **Allowed Role:** Any (`teacher`, `school`, or `admin`)

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Profile retrieved successfully",
  "data": {
    "user": {
      "user_id": "USR-2026-000001",
      "full_name": "Jane Teacher",
      "email": "jane@staffroom.ng",
      "phone": "08000000000",
      "role": "teacher",
      "status": "active"
    },
    "profile": {
      "user_id": "USR-2026-000001",
      "bio": "Passionate educator with over 5 years experience.",
      "skills": "Math, Science, Curriculum Development",
      "experience_years": 5,
      "location": "Lagos",
      "cv_url": "https://api.staffroomng.com/uploads/cvs/jane_cv.pdf",
      "created_at": "2026-07-10 00:00:00",
      "updated_at": "2026-07-10 00:05:00"
    }
  }
}
```

#### Sample Error Response (`401 Unauthenticated`)
```json
{
  "success": false,
  "message": "Authorization header missing or token invalid"
}
```

---

### `PUT /profiles/teacher`
Updates the authenticated teacher's professional profile information.
- **Method:** `PUT`
- **URL:** `https://api.staffroomng.com/api/profiles/teacher`
- **Authentication Requirement:** Yes (`Authorization: Bearer <teacherToken>`)
- **Allowed Role:** `teacher`

#### Request Body (`application/json`)
```json
{
  "bio": "Passionate educator",
  "skills": "Math, Science",
  "experience_years": 5,
  "location": "Lagos"
}
```

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Teacher profile updated successfully",
  "data": {
    "user_id": "USR-2026-000001"
  }
}
```

#### Sample Error Response (`403 Unauthorized`)
```json
{
  "success": false,
  "message": "Access denied. Teacher role required."
}
```

---

### `PUT /profiles/school`
Updates the authenticated school's institutional profile details.
- **Method:** `PUT`
- **URL:** `https://api.staffroomng.com/api/profiles/school`
- **Authentication Requirement:** Yes (`Authorization: Bearer <schoolToken>`)
- **Allowed Role:** `school`

#### Request Body (`application/json`)
```json
{
  "school_name": "Bright Future Academy",
  "address": "123 School Road",
  "lga": "Ikeja",
  "state": "Lagos",
  "website": "https://myschool.com"
}
```

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "School profile updated successfully",
  "data": {
    "user_id": "USR-2026-000002"
  }
}
```

#### Sample Error Response (`400 Validation Error`)
```json
{
  "success": false,
  "message": "school_name and address are required"
}
```

---

### `POST /profiles/upload-cv`
Uploads a curriculum vitae (`cv`) for the authenticated teacher. Validates file size (max 5MB) and type (`pdf`, `doc`, `docx`).
- **Method:** `POST`
- **URL:** `https://api.staffroomng.com/api/profiles/upload-cv`
- **Authentication Requirement:** Yes (`Authorization: Bearer <teacherToken>`)
- **Allowed Role:** `teacher`
- **Content-Type:** `multipart/form-data`
- **Form Field Name:** `cv` (file)

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "CV uploaded successfully",
  "data": {
    "cv_url": "https://api.staffroomng.com/uploads/cvs/jane_cv_64f8a.pdf"
  }
}
```

#### Sample Error Response (`400 Validation Error`)
```json
{
  "success": false,
  "message": "Invalid file type. Only PDF, DOC, and DOCX files are allowed."
}
```

---

### `POST /profiles/upload-logo`
Uploads an official institutional crest or logo (`logo`) for the authenticated school. Validates file size (max 2MB) and type (`jpg`, `jpeg`, `png`, `webp`).
- **Method:** `POST`
- **URL:** `https://api.staffroomng.com/api/profiles/upload-logo`
- **Authentication Requirement:** Yes (`Authorization: Bearer <schoolToken>`)
- **Allowed Role:** `school`
- **Content-Type:** `multipart/form-data`
- **Form Field Name:** `logo` (file)

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Logo uploaded successfully",
  "data": {
    "logo_url": "https://api.staffroomng.com/uploads/logos/school_logo_64f8b.png"
  }
}
```

#### Sample Error Response (`400 Validation Error`)
```json
{
  "success": false,
  "message": "File upload exceeded maximum permitted size of 2MB."
}
```

---

## 9. Features Endpoints

### `POST /features/saved-jobs/{job_id}`
Bookmarks a job vacancy (`job_id`) for later review by the authenticated user. Prevents duplicate saves (`409 Conflict`).
- **Method:** `POST`
- **URL:** `https://api.staffroomng.com/api/features/saved-jobs/1`
- **Authentication Requirement:** Yes (`Authorization: Bearer <token>`)
- **Allowed Role:** Any (`teacher`, `school`, or `admin`)

#### Sample Success Response (`201 Created`)
```json
{
  "success": true,
  "message": "Job saved successfully",
  "data": {
    "saved_job_id": "SAV-2026-001",
    "user_id": "USR-2026-000001",
    "job_id": "JOB-2026-001"
  }
}
```

#### Sample Error Response (`409 Conflict`)
```json
{
  "success": false,
  "message": "You have already saved this job."
}
```

---

### `GET /features/saved-jobs`
Retrieves all bookmarked job vacancies for the authenticated user.
- **Method:** `GET`
- **URL:** `https://api.staffroomng.com/api/features/saved-jobs`
- **Authentication Requirement:** Yes (`Authorization: Bearer <token>`)
- **Allowed Role:** Any

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Saved jobs retrieved successfully",
  "data": {
    "saved_jobs": [
      {
        "saved_job_id": "SAV-2026-001",
        "job_id": "JOB-2026-001",
        "title": "Math Teacher",
        "school_name": "Bright Future Academy",
        "location": "Lagos",
        "salary_range": "100k-150k",
        "saved_at": "2026-07-10 00:20:00"
      }
    ]
  }
}
```

#### Sample Error Response (`401 Unauthenticated`)
```json
{
  "success": false,
  "message": "Unauthenticated"
}
```

---

### `DELETE /features/saved-jobs/{job_id}`
Removes a bookmarked job (`job_id`) from the user's saved jobs list.
- **Method:** `DELETE`
- **URL:** `https://api.staffroomng.com/api/features/saved-jobs/1`
- **Authentication Requirement:** Yes (`Authorization: Bearer <token>`)
- **Allowed Role:** Any

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Job removed from saved list",
  "data": []
}
```

#### Sample Error Response (`404 Not Found`)
```json
{
  "success": false,
  "message": "Saved job entry not found."
}
```

---

### `GET /features/notifications`
Retrieves all system alerts and recruitment notifications for the authenticated user.
- **Method:** `GET`
- **URL:** `https://api.staffroomng.com/api/features/notifications`
- **Authentication Requirement:** Yes (`Authorization: Bearer <token>`)
- **Allowed Role:** Any

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Notifications retrieved successfully",
  "data": {
    "notifications": [
      {
        "notification_id": "NOTIF-2026-001",
        "user_id": "USR-2026-000001",
        "title": "Application Shortlisted",
        "message": "Your application for Math Teacher at Bright Future Academy has been shortlisted.",
        "type": "application_status",
        "is_read": 0,
        "created_at": "2026-07-10 00:22:00"
      }
    ],
    "unread_count": 1
  }
}
```

#### Sample Error Response (`500 Server Error`)
```json
{
  "success": false,
  "message": "Could not fetch notifications"
}
```

---

### `PATCH /features/notifications/{notification_id}/read`
Marks a specific notification item (`notification_id`) as read.
- **Method:** `PATCH`
- **URL:** `https://api.staffroomng.com/api/features/notifications/1/read`
- **Authentication Requirement:** Yes (`Authorization: Bearer <token>`)
- **Allowed Role:** Any

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Notification marked as read",
  "data": {
    "notification_id": "NOTIF-2026-001",
    "is_read": 1
  }
}
```

#### Sample Error Response (`404 Not Found`)
```json
{
  "success": false,
  "message": "Notification not found."
}
```

---

## 10. Admin Endpoints

### `GET /admin/stats`
Retrieves comprehensive marketplace statistics across users, profiles, jobs, and applications.
- **Method:** `GET`
- **URL:** `https://api.staffroomng.com/api/admin/stats`
- **Authentication Requirement:** Yes (`Authorization: Bearer <adminToken>`)
- **Allowed Role:** `admin`

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Statistics retrieved successfully",
  "data": {
    "total_users": 150,
    "total_teachers": 120,
    "total_schools": 28,
    "total_admins": 2,
    "total_jobs": 45,
    "active_jobs": 38,
    "total_applications": 310,
    "pending_verifications": 4
  }
}
```

#### Sample Error Response (`403 Unauthorized`)
```json
{
  "success": false,
  "message": "Access denied. Admin role required."
}
```

---

### `GET /admin/verifications`
Retrieves all pending and processed school institutional verifications.
- **Method:** `GET`
- **URL:** `https://api.staffroomng.com/api/admin/verifications`
- **Authentication Requirement:** Yes (`Authorization: Bearer <adminToken>`)
- **Allowed Role:** `admin`

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Verifications retrieved successfully",
  "data": {
    "verifications": [
      {
        "profile_id": "PROF-2026-002",
        "user_id": "USR-2026-000002",
        "school_name": "Bright Future Academy",
        "address": "123 School Road",
        "state": "Lagos",
        "website": "https://myschool.com",
        "verification_status": "pending",
        "created_at": "2026-07-10 00:00:00"
      }
    ]
  }
}
```

#### Sample Error Response (`403 Unauthorized`)
```json
{
  "success": false,
  "message": "Access denied. Admin role required."
}
```

---

### `PATCH /admin/verifications/{school_profile_id}`
Processes a school verification review, changing institutional trust status.
- **Method:** `PATCH`
- **URL:** `https://api.staffroomng.com/api/admin/verifications/1`
- **Authentication Requirement:** Yes (`Authorization: Bearer <adminToken>`)
- **Allowed Role:** `admin`
- **Allowed Statuses:** `pending`, `verified`, `rejected`

#### Request Body (`application/json`)
```json
{
  "status": "verified"
}
```

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "School verification status updated successfully",
  "data": {
    "profile_id": "PROF-2026-002",
    "verification_status": "verified"
  }
}
```

#### Sample Error Response (`400 Validation Error`)
```json
{
  "success": false,
  "message": "Invalid verification status. Must be pending, verified, or rejected"
}
```

---

## 10A. Teacher Directory, Invitations, and Interviews

### `GET /teachers`
School-only teacher directory. Searches active teachers by `search`, `location`, `qualification`, and minimum `experience_years`.

- **Authentication Requirement:** Yes
- **Allowed Role:** `school`

### `GET /teachers/{user_id}`
Returns an active teacher profile, including qualifications, skills, complete `education_history`, complete `teaching_experience`, location, CV, and contact details.

- **Authentication Requirement:** Yes
- **Allowed Role:** `school`
- **Implemented route:** `GET /api/teachers/{userId}`
- **Authorization:** The `user_id` is taken from the URL, but the authenticated school is taken from the JWT. A school cannot access hidden, inactive, deleted, or non-existent teacher profiles.

#### Sample Success Response (`200 OK`)

```json
{
  "success": true,
  "message": "Teacher profile fetched successfully",
  "data": {
    "user": {
      "user_id": "USR-2026-000001",
      "full_name": "Jane Teacher",
      "email": "jane@staffroom.ng",
      "phone": "08000000000",
      "role": "teacher",
      "status": "active"
    },
    "profile": {
      "user_id": "USR-2026-000001",
      "profile_id": "PROF-2026-001",
      "bio": "Experienced science teacher",
      "skills": ["Biology", "Lesson Planning"],
      "experience_years": 5,
      "qualification": "B.Ed Biology",
      "location": "Benin, Edo",
      "cv_url": "https://api.staffroomng.com/uploads/cvs/jane_cv.pdf",
      "trcn_status": "verified",
      "availability": "Open",
      "profile_visibility": "schools",
      "education_history": [],
      "teaching_experience": []
    }
  }
}
```

The frontend should open this endpoint when a school selects a teacher from the directory. Its `data.user` and `data.profile` objects intentionally match `GET /api/profiles/me`, including complete `education_history` and `teaching_experience`. Compatibility aliases `teacher` and `teacher_profile` are also returned at the response root. Do not send a separate school ID or teacher profile ID. Each successful school request records one view for the authenticated school and target teacher.

### `GET /profiles/teacher/profile-views`
Returns the authenticated teacher's profile-view card metrics and detailed school view history.

- **Authentication Requirement:** Yes (`Authorization: Bearer <teacherToken>`)
- **Allowed Role:** `teacher`
- **Query Parameters:** `page` (default `1`) and `per_page` (default `10`, maximum `50`)

Use `GET /api/profiles/teacher/profile-views` when the API host is `https://api.staffroomng.com`. The non-prefixed `/profiles/teacher/profile-views` alias is also supported.

#### Sample Success Response (`200 OK`)

```json
{
  "success": true,
  "message": "Teacher profile views fetched successfully",
  "data": {
    "summary": {
      "total_views": 12,
      "unique_schools": 5,
      "last_viewed_at": "2026-09-10 14:30:00"
    },
    "views": [
      {
        "view_id": "...",
        "viewed_at": "2026-09-10 14:30:00",
        "school_user_id": "USR-2026-000002",
        "school_name": "Bright Future Academy",
        "school_type": "secondary",
        "state": "Lagos",
        "lga": "Ikeja",
        "logo_url": "/uploads/logos/bright_future.png"
      }
    ],
    "pagination": {
      "current_page": 1,
      "per_page": 10,
      "total": 12,
      "last_page": 2,
      "has_more": true
    }
  }
}
```

The teacher dashboard should use `data.summary.total_views` for the profile-view card and `data.views` for the detailed log. The endpoint is automatically scoped to the authenticated teacher; never send a teacher `user_id` from the frontend.

### `POST /teachers/{user_id}/invite`
Sends a school invitation to a teacher. Optionally provide `job_id` to attach the invitation to one of the school’s open jobs.

```json
{
  "job_id": "<job_id>",
  "message": "We would love for you to apply for this position."
}
```

- **Authentication Requirement:** Yes
- **Allowed Role:** `school`

### Teacher Profile Sections

`PUT /profiles/teacher` accepts professional profile data including `education`, `teaching_experience`, `city`, `state`, `expertise`, `certifications`, `availability_preferences`, `availability`, `available_from`, and `profile_visibility`. Visibility may be `schools`, `applying_schools`, or `nobody`; only `schools` profiles appear in the school directory. Account profile photos are uploaded separately through `POST /account/profile-photo` and returned as `data.user.profile_photo` by `GET /profiles/me`.

Teacher dashboard fields stored by the profile endpoint:

- `expertise`: object keyed by expertise category, each value a string array.
- `certifications`: array of objects containing `id`, `name`, `organisation`, `issueMonth`, and `issueYear`; notes are limited to 300 characters.
- `availability_preferences`: object supporting `employmentTypes`, `workArrangements`, `salaryRange`, `relocationPreference`, and `notes`.
- `city` and `state`: strings stored alongside the combined `location` value.
- Education records support the existing fields plus `education_level`, `start_month`, and `end_month`; months use `01`–`12`.

Teacher documents use `GET|POST /profiles/teacher/documents` and `DELETE /profiles/teacher/documents/{document_id}`. Uploads are multipart with a `document` file, `category` (`supporting`, `certification`, or `education`), and optional `record_id`. Files must be PDF, DOC, DOCX, JPG, or PNG and no larger than 5 MB. Document operations are restricted to the authenticated teacher's own records.

The schema additions for these fields, teacher documents, and interview responses are in `staffroom_api/database/migrations/2026_11_17_teacher_dashboard_persistence.sql`; apply this migration before using the endpoints.

### `DELETE /applications/{application_id}`
Withdraws an active application belonging to the authenticated teacher. Applications that are already accepted, rejected, hired, or withdrawn cannot be withdrawn again.

- **Authentication Requirement:** Yes
- **Allowed Role:** `teacher`

### `GET /applications/{application_id}/interview`
Returns interviews scheduled for an application. The owning teacher and school can access them.

### `POST /applications/{application_id}/interview`
Schedules a virtual or physical interview for an owned application.

```json
{
  "interview_type": "virtual",
  "interview_date": "2026-09-15",
  "interview_time": "10:30:00",
  "meeting_link": "https://meet.google.com/example",
  "instructions": "Please prepare a short teaching demonstration.",
  "candidate_message": "We look forward to meeting you.",
  "template_name": "Mathematics Interview Invitation"
}
```

Use `venue` instead of `meeting_link` for a `physical` interview. Scheduling updates the application to `interviewing` and notifies the teacher.

### `POST /applications/{application_id}/interview/response`

Teacher-only endpoint to respond to the active interview:

```json
{
  "action": "request_another_time",
  "proposed_date": "2026-11-25",
  "proposed_time": "14:30",
  "message": "I am available at this time."
}
```

`action` may be `accept`, `decline`, or `request_another_time`. The last action requires a future `proposed_date` and `proposed_time` in `HH:MM` format. A response is recorded on the interview and a notification is sent to the school.

### Direct teacher invitations

- `GET /teacher-invitations/{invitation_id}` returns the invitation, linked job, and school profile for its recipient.
- `POST /teacher-invitations/{invitation_id}/response` accepts `{ "action": "accept" }` or `{ "action": "decline" }`. A teacher can respond only to their own invitations, and each invitation can be answered once.
- `GET /schools/{school_user_id}` returns the public school profile to authenticated teachers.

---

## 10B. Account and Settings Endpoints

### `GET|PUT|PATCH /account/profile`
Reads or updates the authenticated user’s first name, last name, full name, and phone number.

### `POST /account/password`
Changes the authenticated user’s password. Requires `current_password`, `new_password`, and `confirm_password`. New passwords must contain at least eight characters, one letter, and one number.

### `GET|PUT|PATCH /account/preferences`
Reads or saves notification preferences as a JSON object. Security notifications remain mandatory at the product level.

### `POST /account/email` and `PATCH /account/email`

---

## 10C. Recruitment Integration Additions

All endpoints below use the `/api` prefix (the existing non-prefixed aliases remain available). Protected endpoints require `Authorization: Bearer <token>`.

### Teacher profile and setup

`GET /profiles/me` returns the authenticated account and role profile. For teachers, `data.profile.setup_completed` is the authoritative setup flag and `data.profile.subjects` is a de-duplicated array. The canonical teacher profile also returns `skills`, `teaching_levels`, `education_history`, and `teaching_experience` as arrays; empty history is returned as `[]`. Legacy `work_experience` and `experience_history` aliases are returned temporarily.

`PUT /profiles/teacher` saves professional information and both history collections in one transaction. Omitted `education_history` or `teaching_experience` arrays are left unchanged; submitted empty arrays intentionally clear that category. Existing history IDs are updated only when owned by the authenticated teacher, and records omitted from a submitted category are deleted.

Example request:

```json
{
  "role_title": "Teacher",
  "bio": "Experienced science teacher",
  "experience_years": 5,
  "preferred_employment_type": "full-time",
  "availability": "Open",
  "skills": ["Biology", "Lesson Planning"],
  "teaching_levels": ["SS1 – SS3"],
  "preferred_location": "Benin, Edo",
  "education_history": [{
    "education_id": null,
    "degree": "B.Ed Biology",
    "institution": "University of Benin",
    "start_year": 2015,
    "end_year": 2019,
    "status": "Completed"
  }],
  "teaching_experience": [{
    "experience_id": null,
    "role": "Biology Teacher",
    "school": "Example College",
    "location": "Benin, Edo",
    "start_date": "2020-01",
    "end_date": "2024-06",
    "description": "Taught biology to senior secondary students."
  }]
}
```

Education rules: `degree`, `institution`, `start_year`, and `status` are required; years must be four digits; `end_year` may be null but cannot precede `start_year`; status is `Completed`, `In Progress`, or `Pending`. Experience rules: `role`, `school`, and `start_date` are required; dates use `YYYY-MM`; `end_date` may be null but cannot precede `start_date`; descriptions are limited to 5000 characters. Profile updates require a teacher JWT and return the complete updated profile.

Optional resource endpoints are also available: `POST /profiles/teacher/education`, `PUT|PATCH|DELETE /profiles/teacher/education/{education_id}`, and equivalent `/experience` routes. They enforce ownership through the authenticated `user_id`.

Example curl:

```bash
curl -X PUT "https://api.staffroomng.com/api/profiles/teacher" \
  -H "Authorization: Bearer $TEACHER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"role_title":"Teacher","experience_years":5,"skills":["Biology"],"teaching_levels":["SS1 – SS3"],"education_history":[],"teaching_experience":[]}'
```

### Applications

- `GET /applications/apply/{job_id}` is teacher-only and returns `already_applied`, `existing_cv_url`, and `requirements` so the frontend can render the apply form (CV, cover letter, additional info) before submission.
- `POST /applications/apply/{job_id}` requires `cover_letter` (minimum 30 characters). A CV is required: send a `cv` file (multipart) or have one already on the teacher's profile; uploading a new `cv` here also updates the profile CV. `additional_info` is optional free text. The apply button alone (no cover letter or CV) is rejected with `400`.
- `GET /applications/{application_id}` returns an application only to its teacher, owning school, or an administrator.
- `GET /applications/my-applications?page=1&per_page=10` returns the teacher's applications and `pagination` metadata.
- `GET /applications/job/{job_id}?page=1&per_page=10` returns applications for a job only when the authenticated school owns that job.
- `PATCH /applications/{application_id}/status` accepts `status`. When `status` is `rejected`, `message` (or `rejection_message`) is required and is returned to the teacher. Repeating the current status returns `409`.

Application list responses expose `application_id`, `job_id`, `teacher_id`, `status`, `rejection_message`, `cv_url`, `additional_info`, timestamps, and relevant job/teacher fields.

Application email events:

- After a teacher submits an application, the school account email receives a StaffRoom-branded message containing the teacher name, teacher email, job title, and application ID.
- When a school changes an application to `shortlisted`, the teacher receives a StaffRoom-branded message explaining the next recruitment stage and that interview details will follow.
- When the school schedules an interview, the teacher receives a StaffRoom-branded message containing the interview format, date, time, venue or meeting link, instructions, and candidate message.
- These tailored emails replace the generic notification email for the same event, preventing duplicate messages. In-app notifications are still created.

### Search and pagination

`GET /jobs` supports composable `subject`, `level`/`teaching_level`, `location`, `experience`, `state`, `page`, and `per_page` filters. `GET /teachers` supports `search`, `subject`, `location`, `experience_min`, `experience_max`, `trcn_status`, `qualification`, `page`, and `per_page`. Both return a list plus `pagination` with `current_page`, `per_page`, `total`, `last_page`, and `has_more`.

`GET /jobs?recommended=1&page=1&per_page=10` is teacher-only and returns open jobs ranked deterministically by subject and location matches, including `relevance_score`.

Teacher levels `Pre KG` and `KG` are accepted as job/profile values without removing existing levels.

### Saved teachers and alerts

- `GET /features/saved-teachers` lists saved teachers for the authenticated school.
- `POST /features/saved-teachers/{teacher_user_id}` saves a teacher; duplicate saves are idempotent.
- `DELETE /features/saved-teachers/{teacher_user_id}` removes a saved teacher.
- `GET /features/job-alerts` returns the authenticated teacher's preferences.
- `PUT|PATCH /features/job-alerts` accepts `{ "subjects": ["Mathematics"], "teaching_level": "KG", "location": "Benin City", "enabled": true }`.

### Notifications

`GET /features/notifications?page=1&per_page=10` returns notifications, pagination, and `unread_count`. `PATCH /features/notifications/{notification_id}/read` marks only the owner's notification as read. `DELETE /features/notifications/{notification_id}` deletes only the owner's notification. Notification records may include `related_id` and `related_type`.

After an in-app notification is persisted, the API also sends a Staffroom-branded email to the recipient by default. Set `email_notifications` to `false` through `PUT|PATCH /account/preferences` to opt out. SMTP failures are logged server-side and do not roll back the notification or recruitment event.

### Database migration

Run `database/migrations/2026_09_03_staffroom_backend.sql` followed by `database/migrations/2026_09_05_teacher_profile_unified.sql`. The latter adds teacher professional fields and normalized `teacher_education` and `teacher_experience` tables with uniqueness constraints and user indexes. The live hosting database does not enforce the optional foreign keys, so the API enforces ownership on every history read, update, and delete using the authenticated `user_id`.
Starts and completes a verified email change. `POST` accepts `{ "email": "new@example.com" }`; `PATCH` accepts `{ "code": "123456" }`. The code is valid for ten minutes.

All account and settings endpoints require a valid JWT.

---

## 10C. Dashboard

### `GET /dashboard`
Returns role-specific home-screen metrics. Schools receive active jobs, draft jobs, total applicants, shortlisted candidates, and scheduled interviews. Teachers receive applications, shortlisted applications, and saved jobs.

- **Authentication Requirement:** Yes
- **Allowed Role:** Any authenticated user

---

## 11. Health Endpoint

### `GET /health`
Authenticated liveness and health verification check for authorized clients and monitoring systems.
- **Method:** `GET`
- **URL:** `https://api.staffroomng.com/health`
- **Authentication Requirement:** Yes (`Authorization: Bearer <token>`)
- **Allowed Role:** Any authenticated user

#### Sample Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "StaffRoom API is running"
}
```

#### Sample Error Response (`500 Server Error`)
```json
{
  "success": false,
  "message": "Database connection failed"
}
```

---

## Web Push Notifications

The web app and installed PWA use the browser's standard Push API and the PHP API's VAPID sender. No Firebase SDK or push-provider account is used. Browser push delivery still requires the push service built into the user's browser.

### Setup

1. Apply `database/migrations/2026_11_17_web_push_subscriptions.sql` to the API database.
2. From the API project root, run `php scripts/generate_vapid_keys.php`.
   - On XAMPP/Windows, set OpenSSL's config before starting PHP, for example in PowerShell:
     ```powershell
     $env:OPENSSL_CONF = 'C:\xampp\php\extras\ssl\openssl.cnf'
     $env:HOME = $env:USERPROFILE
     php scripts\generate_vapid_keys.php
     ```
3. Store the generated values in the API server's untracked `.env` file:
   - `WEB_PUSH_PUBLIC_KEY`
   - `WEB_PUSH_PRIVATE_KEY_BASE64`
   - `WEB_PUSH_SUBJECT` (a `mailto:` address or HTTPS contact URL)
4. Ensure the API host has PHP OpenSSL and cURL extensions enabled, and serve the frontend over HTTPS.
   - On Windows, configure `OPENSSL_CONF` for the PHP web server process too, before Apache starts.
5. In Settings, each user can enable push notifications separately for that browser or installed PWA.

Keep `WEB_PUSH_PRIVATE_KEY_BASE64` secret and do not commit it. The public key endpoint verifies that the configured public/private keys match.

### Endpoints

- `GET /api/push/vapid-key` — returns the public VAPID key to an authenticated user.
- `POST /api/push/subscriptions` — saves the current browser's subscription (`endpoint`, `keys.p256dh`, and `keys.auth`).
- `DELETE /api/push/subscriptions` — removes the current browser subscription using `{ "endpoint": "..." }`.

The API sends a push after creating an in-app notification. Expired browser subscriptions (HTTP 404/410) are deleted automatically. Push delivery failures are logged and do not prevent the in-app notification from being stored.
