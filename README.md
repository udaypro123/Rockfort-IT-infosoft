# Rockfort Construction Management Platform

## 1. Project Overview

Rockfort is a construction management application for organizing projects, teams, tasks, contractors, inventory, expenses, documents, approvals, and operational dashboards. It supports multiple organizations, role-based access, and real-time updates.

## 2. Technology Stack

- **Frontend:** React 19, TypeScript, Vite, React Router, DnD Kit, Recharts, Socket.IO Client
- **Backend:** Node.js 22, Express 5, TypeScript, Zod, JWT, Socket.IO
- **Database:** MongoDB 7 with Mongoose
- **Infrastructure:** Docker Compose, multi-stage Docker builds, Nginx
- **Tests and quality:** Vitest, Supertest, Testing Library, ESLint, Oxlint

## 3. Architecture and Folder Structure

```text
rockfort_backend/
  src/
    config/       Environment configuration
    controllers/  HTTP input/output handling
    dbc/          Domain and database services
    db/           MongoDB connection and demo seeder
    middleware/   Authentication, validation, and error handling
    models/       Mongoose schemas and indexes
    routes/       Express API routes
    utils/        Shared validation utilities
  tests/          Backend unit and MongoDB integration tests

rockfort_frontend/
  src/
    app/          Application entry composition and routes
    components/   Shared layout and theme components
    contexts/     Theme context
    features/     Feature-based pages, APIs, hooks, types, and components
    services/     Shared services
    shared/       API client and common types
  Dockerfile      Production frontend build and Nginx runtime

.github/workflows/ci.yml
Dockerfile         Production backend build and runtime
docker-compose.yml Full-stack local deployment
```

Request flow: Browser → React application → Express route/controller → domain service (`dbc`) → Mongoose → MongoDB. JWT authentication is used for HTTP and Socket.IO connections. Services enforce organization and project scoping.

## 4. Features Implemented

- JWT sign-in, user roles, and organization-scoped access
- Projects, phases, milestones, team assignments, and approvals
- Tasks, status changes, comments, assignments, and dependencies
- Contractor profiles, project assignments, and invoices
- Materials, stock adjustments, requests, and approval workflows
- Dashboards, budget/expense views, and project filtering
- Project document upload, listing, download, and deletion
- Notifications, activity log, and Socket.IO updates
- Pagination and search on supported collection endpoints
- Role-based local demo data with tasks, notifications, project documents, and contractor progress histories

## 5. Installation Instructions

Requirements: Node.js 22+, npm, and MongoDB 7+ for local backend development.

Install reproducibly from the project root:

```bash
npm ci --prefix rockfort_backend
npm ci --prefix rockfort_frontend
```

For local development:

1. Copy `rockfort_backend/.env.example` to `rockfort_backend/.env.development`.
2. Set `MONGODB_URI` to your local MongoDB instance, and set a private `JWT_SECRET` of at least 32 characters.
3. Configure `SEED_PASSWORD` if you intend to run the demo seeder.
4. Start the backend and frontend in separate terminals:

   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

Default development URLs are `http://localhost:5000` (API) and `http://localhost:5173` (web app). The MongoDB URI in the example file is configurable; configure a replica set when using MongoDB transactions.

To seed **disposable local development data only**, run `npm run seed`. The script deletes existing application records in the configured database before inserting the demo data. It refuses to run when `NODE_ENV=production`. Never point this destructive seeder at production or shared data.

## 6. Environment Variables

Backend variables are documented in `rockfort_backend/.env.example`:

| Variable | Purpose |
|---|---|
| `NODE_ENV` | `development`, `test`, or `production` |
| `PORT` | Backend HTTP port |
| `MONGODB_URI` | MongoDB connection URI |
| `JWT_SECRET` | Signing secret; at least 32 characters, explicitly configured in production |
| `JWT_EXPIRES_IN` | JWT lifetime (for example `7d`) |
| `CLIENT_URL` | Allowed frontend origin |
| `UPLOAD_DIRECTORY` | Local document storage directory |
| `SEED_PASSWORD` | Password assigned to seeded demo users; development/testing only |

Frontend variables are documented in `rockfort_frontend/.env.example`:

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Backend API base URL |
| `VITE_SOCKET_URL` | Socket.IO server origin |

The root `.env.example` contains the Docker Compose `JWT_SECRET` variable. Replace its placeholder with a random secret before starting containers. Do not commit `.env` files or put real credentials in examples.

## 7. Docker Setup

Docker Desktop (or a compatible Docker Engine) and Docker Compose are required.

1. Copy root `.env.example` to `.env`.
2. Replace the `JWT_SECRET` placeholder with a unique random value of at least 32 characters.
3. Start the stack:

   ```bash
   docker compose up --build
   ```

The Compose stack includes MongoDB 7, a one-node replica set, backend API, and Nginx-served frontend. MongoDB data persists in the `rockfort_mongo` volume. Health checks gate service startup. The backend container runs as a non-root user.

Open `http://localhost:5173`; the API health endpoint is `http://localhost:5000/api/health`. Docker runtime behavior should be verified on a machine with its Docker daemon running.

## 8. Demo Credentials

These are **seeded local test accounts only**, not production accounts. The seeder assigns the same `SEED_PASSWORD` to each seeded account. The sample value in `rockfort_backend/.env.example` is `RockfortDemo2026!`; change it before seeding if desired.

| Test role | Seeded test email |
|---|---|
| Super Admin | `superadmin@rockfort.local` |
| Organization Admin | `user1@rockfort.local` |
| Project Manager | `user3@rockfort.local` |
| Site Engineer | `user5@rockfort.local` |
| Contractor | `user7@rockfort.local` |
| Sub Organization Admin | `user39@rockfort.local` |

The demo seeder is destructive and disabled in production. Do not use these test accounts or passwords in a deployed environment.

## 9. API Documentation

All API routes are under `/api`. Protected routes require `Authorization: Bearer <JWT>`.

| Prefix | Purpose |
|---|---|
| `/api/health` | Service health |
| `/api/auth` | Registration, login, current user, password reset, and user management |
| `/api/organizations` | Organization records and management |
| `/api/projects` | Project CRUD, project details, and milestone review |
| `/api/tasks` | Task listing/creation, status changes, and comments |
| `/api/dashboard` | Dashboard metrics and optional project filtering |
| `/api/contractors` | Contractor records and invoice operations |
| `/api/inventory` | Materials, stock adjustments, material requests, and reviews |
| `/api/expenses` | Expenses and budget reporting |
| `/api/documents` | Document listing, upload, download, and deletion |
| `/api/notifications` | Notifications and activity records |

Request bodies and route permissions are validated by the backend. See `rockfort_backend/src/routes/` and corresponding controllers for the route handlers and accepted request fields.

## 10. Testing Instructions

Run from the repository root:

```bash
npm run typecheck
npm test
npm test --prefix rockfort_frontend
npm run lint
npm run build
docker compose config --quiet
```

The backend tests include unit/API tests and a MongoDB integration test for simultaneous material-request approvals. That integration test requires MongoDB reachable at `MONGODB_INTEGRATION_URI`, or at its default local integration URI. GitHub Actions starts MongoDB for CI. Frontend tests use Vitest and Testing Library.

## Known Limitations

- Password-reset email delivery is not configured; development uses a simulated OTP flow.
- Docker container startup and browser-based UI behavior should be manually verified in the target environment.
- Frontend production build may report a bundle-size advisory.
