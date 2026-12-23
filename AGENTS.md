# Ascend contributor instructions

## Project and stack

Ascend is a digital-book platform under development. The current code supports account authentication, publisher verification and profiles, publisher book and chapter management, media uploads, author and category management, and admin book review and publishing. Reader progress, bookmarks, highlights, notes, AI/RAG assistance, and discussions are roadmap items described in `README.md`.

- Frontend uses React, TypeScript, Vite, React Router, Tailwind CSS, Axios, and Zod.
- Backend uses Node.js, Express 5, TypeScript, Zod, MongoDB/Mongoose, Redis for OTP and password-reset tokens, JWTs, Argon2, Nodemailer, and Pino. AWS S3 stores media and publisher uploads. A node-cron job processes storage cleanup.

## Backend architecture, SOLID principles, and dependency injection

- Under `backend/src`, `server.ts` manages connections, the HTTP listener, and the cleanup job lifecycle. `app.ts` mounts Express middleware and routers. `routes/` wires route constants, authentication and role checks, upload or validation middleware, and bound controller methods.
- Keep HTTP concerns in `controllers/` and `middlewares/`. Controllers read validated input and authenticated identity, call services, and send responses. Keep business rules, ownership checks, and workflow transitions in `services/`. Keep Mongoose queries, projections, and conditional updates in `repositories/`, and schemas, indexes, and document types in `models/`.
- Use the existing constructor injection in `config/dependencies.ts`. Wire concrete implementations there and type consumers against the interfaces in `interfaces/service/` and `interfaces/repository/`. Keep contracts focused on the needs of their consumers and preserve their behavior when substituting an implementation. Extend behavior through a compatible implementation when an existing contract fits. Reuse `IBaseRepository` and `BaseRepository` where generic CRUD fits. Specialized repositories such as refresh sessions can implement their contract directly.
- Preserve conditional updates that check ownership or expected workflow state. When a workflow uses a MongoDB transaction, pass the same `ClientSession` through participating repository calls. Publisher verification needs a MongoDB deployment that supports transactions.

## TypeScript, DTOs, mapping, and validation

- Follow each app's TypeScript and ESLint configuration. In the backend, account for strict mode, unchecked indexed access, and exact optional properties. Narrow unknown values and omit optional fields when absent unless the contract calls for `null`. Use type-only imports for symbols used only as types and match nearby import paths and naming.
- Define API input and output contracts in `dtos/` and shared backend types in `types/`. Use explicit DTO interfaces or unions, or infer a type where it already follows a schema. Keep DTOs and frontend API types aligned with the actual serialized payload.
- Map persistence objects to explicit response fields. Reuse `UserMapper` and `PublisherMapper` where applicable, and follow the feature's existing mapping location, such as book mapping in `BookService`. Serialize ObjectIds to strings for API IDs and keep password hashes and private registration storage keys out of response DTOs.
- Put request Zod schemas in `validators/`. Use `validate(schema)` for bodies, which replaces `req.body` with parsed data, and `validateQuery(schema)` for queries, which puts parsed data in `res.locals.validatedQuery`. Run multipart parsing before body validation on upload routes. Preserve query coercion and defaults, and keep ownership and workflow checks in services.

## Errors and API responses

- Use `HttpStatusCode`, the existing route and message constants where applicable, and `sendSuccessResponse` from `utils/api-response.util.ts`. Success responses have `{ success: true, message, data? }`. Error responses have `{ success: false, message, errors? }`. The helpers omit absent optional fields.
- Use the appropriate `AppError` subclass for expected failures and let Express forward errors to the final `errorMiddleware`. It logs expected errors and sends their status and message. The shared Zod middleware returns a generic 400 message for invalid bodies or queries. Unexpected failures are logged with diagnostic details and return a generic 500. Preserve client-used fields such as `errors.code` on blocked-account login responses.

## AWS S3 and cleanup

- Use `IStorageService` for storage operations and keep AWS SDK calls in `S3StorageService` and S3 client setup in `config/s3.ts`. Configure `AWS_S3_BUCKET` and check `AWS_REGION` and `PUBLIC_ASSET_BASE_URL` for the environment.
- Book and chapter media use a presigned PUT followed by a completion request. Preserve the ownership, allowed key prefix, filename, and S3 metadata checks before saving the object reference. Keep chapter media and publisher registration documents and profile photos private. Public URL generation only accepts keys containing `/public/`.
- Publisher registration documents and profile photos use separate Multer multipart routes and backend uploads. Preserve the 10 MB document and 5 MB photo limits. Registration documents use authorized, 60-second inline signed links with private, no-store cache behavior.
- Preserve durable cleanup tasks for abandoned publisher uploads and existing removal flows. Publisher uploads are staged before adoption, and adoption cancels the pending cleanup task in the same MongoDB transaction. The cleanup job claims tasks with lock tokens and retries failed deletions.

## Frontend conventions

- Under `frontend/src`, register screens in `app/router.tsx`, use role layouts in `layouts/` and `routes/ProtectedRoute.tsx` for gated routes, and keep route screens in `pages/` and reusable UI in `components/`. Keep server-side authorization on protected APIs.
- Reuse auth and theme context through the hooks in `hooks/` and use the Tailwind theme tokens in `index.css`. Follow the existing loading, error, and form feedback patterns. Keep client Zod schemas in `schemas/` and API types in `types/`.
- Put API calls in the relevant `services/` module and use `services/api/axios.ts` for backend requests. It uses `VITE_API_BASE_URL`, sends credentials for the refresh cookie, and attaches the in-memory access token. Preserve `FormData` field names for publisher uploads, and send raw file bytes directly to S3 for presigned media PUTs without the backend Axios client.

## Development, linting, builds, and tests

- Use the package scripts from each app directory. Both apps provide `npm run dev`, `npm run lint`, and `npm run build`. The backend build runs `tsc`; the frontend build runs `tsc -b` and Vite. Run lint and build for each affected app before handoff. The backend also provides `npm run format:check`; use its Prettier settings when editing backend files.
- For changes to publisher verification, registration documents, or related access controls, run `node --import tsx --test src/tests/publisher-workflow.spec.ts` from `backend/`. Set `PUBLISHER_TEST_MONGO_URI` to a local replica set for the integration case. It creates and drops a disposable database and substitutes S3, Redis OTP, and email. Without the URI, only the signing test runs. Neither app defines an `npm test` script.
- Use `frontend/.env.example` for the frontend API URL and read `backend/src/config/` for backend environment settings. Keep local secrets and generated output out of Git.

## Git workflow

- Before editing files for a new feature, fix, refactor, or documentation change, create and switch to a dedicated topic branch from `main`. If the current branch is already dedicated to the same task, continue on it. Keep unrelated work on separate branches.
- Check `git status` before editing, preserve existing work, and keep diffs focused. History shows topic branches merged through pull requests into `main` and commit subjects such as `feat(book):` and `refactor(backend):`. Follow those examples for new work. Review the diff and report any checks you could not run.

## Open questions

- Which Node.js version should contributors and deployments use? The manifests do not declare a Node engine.
- Which checks are required in CI or before a pull request can merge? No CI workflow is checked in.
- Is there a maintained backend environment template? The root README refers to one, but only the frontend example is tracked.
