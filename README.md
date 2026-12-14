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

## Implementation Roadmap

Ascend already supports user accounts, publisher verification and profiles, publisher book and chapter management, and admin review and publishing. Visitors can browse published books and open public previews. The roadmap continues with the existing `Book` model, INR pricing stored in paise, and the current user, publisher, and admin roles.

| Order | Milestone | Status | Scope |
| --- | --- | --- | --- |
| 1 | User profile | Complete | View account details, edit the display name, and upload a profile photo. |
| 2 | Book discovery | Complete | Browse the public catalog or signed-in Explore, search by title, and filter by active category. |
| 3 | Wishlist and cart | Next | Users can save books, manage their cart, and resume on any device. Each list has one entry per user and book. Cart prices come from the server, and unavailable or already-owned books are identified. |
| 4 | Orders, purchase, My Books, and chapter access | Planned | Users can buy books in a payment sandbox, claim free books, see order history and receipts, and open their books after confirmed checkout. The backend grants access once and authorizes private chapter text and short-lived media URLs. Cancelled or failed payments can be retried. |
| 5 | Admin coupons, commission, and financial controls | Planned | Admins can create, schedule, disable, and inspect coupon codes. Checkout enforces eligibility and redemption limits under concurrent requests. Order lines retain the original prices, allocated discounts, and commission terms. Refunds and disputes reconcile order, access, and publisher earnings records. |
| 6 | Publisher dashboard, payouts, and admin reports | Planned | Publishers see live published-book counts, unique users with book access, sales, pending and available earnings, and payout history. They can view buyers of their own books and request a withdrawal. Admins can inspect payment, refund, commission, and payout reports by date and publisher, review withdrawal requests, and reconcile transfers. Existing book management remains part of the publisher dashboard. |
| 7 | Enrollment, reading progress, and reviews | Planned | A purchase or free claim grants enrollment once. Users can resume from their last chapter or media position, mark a chapter complete, and see book-level progress. Enrolled users can post or edit one rating and review per book. Admins can moderate reported reviews. |
| 8 | Notification inboxes and email | Planned | Users receive order, refund, and access updates. Publishers receive verification, book review, sale, and payout updates. Admins receive review queue, payout, and payment exception updates. Each role has an inbox with unread state and links to the relevant records. |
| 9 | Book AI chat | Planned | Eligible users can ask questions about a book they can access and receive answers grounded in its current chapter content, with chapter citations. Content changes trigger reindexing, and access revocation also revokes chat access. Track usage and cap costs per user. |

### Dependencies and release decisions

- **Orders and access.** Recalculate prices in checkout, preserve immutable order line snapshots, and confirm payments through verified provider events. Finalize an order, grant access, remove purchased cart lines, and record the event together in a MongoDB transaction. Design duplicate-event handling and payment reconciliation before accepting live payments.
- **Coupons, earnings, and refunds.** Start with one code per order and decide which books qualify, who funds the discount, and how it affects commission. Record money movements in a ledger so pending, available, reserved, and paid amounts can be reconciled. Decide the commission rate and basis, settlement delay, refund rules, and how refunded or withdrawn titles affect existing users before going live.
- **Publisher payouts and buyer privacy.** Choose a payment provider and a payout onboarding and verification flow. Start withdrawals with admin approval. Reserve the amount before initiating a transfer and reconcile the final provider outcome. Limit buyer information to the publisher's own sales and define the fields publishers need before exposing personal details.
- **Notifications.** Record durable events alongside payment, payout, and publishing changes as each workflow ships. Use those events for the later inbox and retry email delivery independently of the underlying transaction.
- **Release checks.** Exercise the complete buyer-to-publisher flow using sandbox transactions, including duplicate events, payment failure, refunds, coupon limits, and payout failure. Use a MongoDB replica set for transaction tests. Before live launch, agree on receipt and tax requirements, privacy and retention, and the support process for payment and access issues.

Bookmarks, highlights, notes, and book discussions remain follow-up features from the original roadmap. Changes to the sign-in email need a separate verification flow.

## License

This project is currently developed for learning and portfolio purposes.
