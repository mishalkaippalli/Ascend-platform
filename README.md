# Ascend — Interactive Digital Content Platform

Ascend is a full-stack platform designed to make reading and consuming digital books more engaging through interactive features, AI-powered assistance, and community discussions.

Readers can explore books, read chapters, track their progress, highlight important passages, take notes, ask questions about book content using AI, and participate in discussions.

Publishers can publish and manage books, while administrators oversee platform operations, content approval, and moderation.

**Read 📖 · Listen 🎧 · Watch 🎬 · Ask AI 🤖 · Discuss 💬**

## Project Status

🚧 **Currently under development.**

The MVP focuses on books, with an architecture designed to support additional content types in the future.

## Tech Stack

### Frontend
- React.js
- TypeScript
- Vite
- Tailwind CSS
- React Router
- Axios
- Zod

### Backend
- Node.js
- Express.js
- TypeScript
- Layered Architecture
- Repository Pattern
- Dependency Injection

### Database and Storage
- MongoDB
- Mongoose
- Redis — OTP storage

### Authentication and Security
- Argon2 — password hashing
- OTP-based email verification
- Access and refresh tokens
- Authentication and authorization middleware
- Input validation and centralized error handling

## Core Features

### Authentication and User Management
- User registration and email verification
- Login and token-based authentication
- Refresh token rotation and logout
- Forgot password and password reset
- Role-based access control

### Book Management
- Publisher registration and management
- Create, edit, and manage books
- Book metadata and author information
- Organize books into chapters
- Upload book covers, reading content, and supporting media
- Submit books for administrative approval

### Interactive Reading
- Read books chapter by chapter
- Track reading progress and resume where you left off
- Bookmark books and chapters
- Highlight important passages
- Add personal notes

### AI-Powered Book Assistant
- Ask questions about a book's content
- Get explanations of selected passages
- Generate chapter summaries
- Retrieve relevant information using Retrieval-Augmented Generation (RAG)

### Community Discussions
- Participate in book-level and chapter-level discussions
- Comment and reply to discussions
- Hide spoilers behind spoiler warnings
- Support discussion moderation

### Administration
- Manage users and publishers
- Review and approve submitted books
- Moderate discussions and reported content
- Manage platform settings

*Features are part of the planned MVP scope and are being implemented progressively.*

## User Roles

- **User** — Explore and read books, track progress, manage bookmarks and notes, interact with the AI assistant, and participate in discussions.
- **Publisher** — Create and manage books, organize chapters, upload content, and submit books for approval.
- **Admin** — Manage users and publishers, approve content, moderate discussions, and oversee the platform.

## Architecture

The backend follows a **Layered Architecture** with an emphasis on maintainability, separation of concerns, and testability.

Key principles and patterns:

- Repository Pattern
- SOLID Principles
- Object-Oriented Programming
- Dependency Injection
- DTOs (Data Transfer Objects)
- Separation of concerns

### High-Level Request Flow

```text
Client
  ↓
Routes
  ↓
Middleware
  ↓
Controller
  ↓
Service
  ↓
Repository
  ↓
Model
  ↓
MongoDB
```

The frontend and backend are maintained as separate applications.

## Project Structure

```text
Ascend/
├── backend/
│   └── src/
│       ├── controllers/
│       ├── services/
│       ├── repositories/
│       ├── models/
│       ├── routes/
│       ├── middlewares/
│       ├── dtos/
│       ├── types/
│       ├── utils/
│       ├── config/
│       ├── app.ts
│       └── server.ts
│
├── frontend/
│   └── src/
│       ├── components/
│       ├── pages/
│       ├── services/
│       ├── schemas/
│       ├── types/
│       └── ...
│
├── .gitignore
└── README.md
```

*The directory structure above illustrates the intended organization; adjust it to match the actual files in the repository.*

## Getting Started

### Prerequisites

- Node.js
- npm
- MongoDB
- Redis

### 1. Clone the Repository

```bash
git clone <repository-url>
cd Ascend
```

### 2. Set Up the Backend

```bash
cd backend
npm install
```

Create a `.env` file using the project's environment variable template and configure the required settings, including the MongoDB connection, Redis connection, authentication secrets, and email service.

Start the development server:

```bash
npm run dev
```

The backend runs at:

```text
http://localhost:4000
```

### 3. Set Up the Frontend

Open a separate terminal:

```bash
cd frontend
npm install
```

Configure the frontend environment variables according to the project's environment template, then start the development server:

```bash
npm run dev
```

Use the local URL printed by Vite to access the application.

### Local error logging (Windows)

Open Docker Desktop. From the project root in PowerShell, start Alloy, Loki, and Grafana.

```powershell
docker compose -f observability/compose.yaml up -d
```

On later runs, you can start the existing `observability` group from Docker Desktop's **Containers** view.

Stop any backend instance you already have running. Start the backend with log capture from the project root.

```powershell
.\observability\start-backend.ps1
```

Start the frontend as usual. To verify the setup, submit the login form with a test account and an incorrect password. Open [Grafana](http://localhost:3000), choose **Explore → Loki**, select **Last 5 minutes**, and run this query in **Code** mode.

```logql
{service_name="ascend-backend", event="http_error"}
```

Look for a `POST /api/auth/login` entry with status `401`.

The script writes one Git-ignored `http-errors-YYYY-MM-DD.ndjson` file per UTC day under `observability/logs/`. It keeps 30 days by default and removes expired daily files at startup and on the first HTTP error of a new UTC day. To change local retention, pass `-RetentionDays`, for example `.\observability\start-backend.ps1 -RetentionDays 7`.

Loki manages its own 30-day retention. Alloy also reads the older undated `http-errors.ndjson` file, which requires separate cleanup. If Alloy was already running when its configuration changed, reload it with `docker compose -f observability/compose.yaml restart alloy`.

### Publisher verification

Deploy the backend and frontend together. Publisher signup now sends a multipart form with one registration document. MongoDB must support transactions, and the upload request limit at any reverse proxy must allow a 10 MB file plus the multipart form fields.

Keep `publishers/*/private/registration/*` outside public S3 and CDN access. Grant the backend permission to upload, read, and delete objects in that prefix. Admins and publishers preview registration documents through authenticated API routes. The backend reads the file from S3 and the preview stays inside the application. Existing approvals carry forward, and publishers with older pending applications can submit their document from their profile.

Run the publisher integration test against a local MongoDB replica set. The test creates a disposable database and substitutes S3, Redis OTP, and email delivery.

```bash
cd backend
PUBLISHER_TEST_MONGO_URI='mongodb://127.0.0.1:27017/?replicaSet=rs0' \
  node --import tsx --test src/tests/publisher-workflow.spec.ts
```

## Future Direction

Ascend's initial release focuses exclusively on books. The architecture may be extended in the future to support additional content types, such as articles and podcasts, without making them part of the current MVP.

## License

This project is currently developed for learning and portfolio purposes.
