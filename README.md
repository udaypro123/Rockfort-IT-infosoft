# Rockfort Construction Management Platform

## Overview

A MERN-style construction management platform for organizations, projects, teams, tasks, contractors, inventory, expenses, documents, approvals, dashboards, and real-time updates.

## Features

- JWT authentication and role-based authorization
- Organization-scoped multi-tenant project data
- Projects, phases, milestones, and approval history
- Task Kanban board, comments, dependencies, and assignments
- Contractor profiles, project assignments, invoices, and approvals
- Material inventory, stock movements, and material approvals
- Dashboard metrics and project filtering
- Project documents with stored-file isolation
- Socket.IO project and organization events
- Pagination, filtering, sorting, and seeded demo data

## Technology Stack

- Backend: Node.js, Express, TypeScript, Mongoose/MongoDB, JWT, Socket.IO
- Frontend: React, TypeScript, Vite, TanStack Query patterns, Dnd Kit, Recharts
- Infrastructure: Docker Compose, MongoDB 7

## Architecture

```text
rockfort_backend/src/
  controllers/  HTTP validation and responses
  dbc/          Database/application services
  middleware/   Authentication and authorization
  models/       Mongoose schemas and indexes
  routes/       API route definitions
  db/           Connection and demo seed

rockfort_frontend/src/
  app/          Application shell and route composition
  features/     Feature pages, components, hooks, APIs, and types
  components/   Shared layout, common, and UI components
  contexts/     Application theme context
  hooks/        Shared React hooks
  services/     Cross-feature application services
  shared/       API client and shared types
```

## Local Setup

1. Install dependencies:
   ```bash
   npm install --prefix rockfort_backend
   npm install --prefix rockfort_frontend
   ```
2. Copy `rockfort_backend/.env.example` to `rockfort_backend/.env.development`.
3. Set `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL`, `PORT`, `UPLOAD_DIRECTORY`, and `SEED_PASSWORD`.
4. Start MongoDB locally.
5. Seed disposable demo data:
   ```bash
   npm run seed
   ```
6. Start the services:
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

The frontend uses `http://localhost:5173` and the backend uses `http://localhost:5000` by default.

## Docker

```bash
docker compose up --build
```

Services: MongoDB, backend, and frontend. MongoDB data persists in the `rockfort_mongo` volume. The backend waits for MongoDB health, and the frontend waits for backend health.

## Demo Credentials

The destructive demo seeder resets its database and is blocked in `NODE_ENV=production`. The configured `SEED_PASSWORD` is used for every seeded account.

- Super Admin: `superadmin@rockfort.local`
- Organization Admin: `user1@rockfort.local`
- Project Manager: `user3@rockfort.local`
- Site Engineer: `user5@rockfort.local`
- Contractor: `user7@rockfort.local`
- Sub Organization Admin: `user25@rockfort.local`

The seeded password is the value of `SEED_PASSWORD`.

## Role-Permission Matrix

| Capability | Super Admin | Org Admin | Sub Org Admin | Project Manager | Site Engineer | Contractor |
|---|---|---|---|---|---|---|
| Global organizations/projects | Yes | No | No | No | No | No |
| Organization users | Global/Org scoped | Yes | Delegated | No | No | No |
| Project create/update/delete | Global | Yes | Yes | Create/update | No | No |
| Task create/status/comment | Global | Yes | Yes | Yes | Assigned/create | Assigned |
| Milestone/invoice approval | Yes | Yes | Yes | Yes | No | No |
| Material approve/reject | Yes | Yes | Yes | Yes | No | No |
| Inventory add/adjust | Yes | Yes | Yes | Yes | Adjust | No |
| Document upload/delete | Global/upload/delete | Yes | Yes | Yes | Upload | No |
| Assigned project access | All | Org scoped | Org scoped | Team scoped | Assigned-task scoped | Assigned-project scoped |

## API Overview

- `/api/auth`: login, registration, current user, password reset, user management
- `/api/projects`: project CRUD and milestone review
- `/api/tasks`: task listing, creation, status changes, comments
- `/api/dashboard`: organization/project dashboard metrics
- `/api/contractors`: contractor profiles and invoices
- `/api/inventory`: materials, adjustments, requests, approvals
- `/api/expenses`: organization/project expenses
- `/api/documents`: upload, list, download, delete
- `/api/notifications`: notifications and activity
- `/api/organizations`: organization records

## Important Relationships

- A project belongs to one organization and has a team.
- A task belongs to one project and organization, with assignees and dependencies.
- A contractor profile belongs to one organization and one user; `assignedProjects` controls contractor access.
- Material requests belong to an organization, project, engineer, and material.
- Documents belong to an organization and project and store a server-generated safe filename.
- Approval history records reviewer, decision, comment, and timestamp.

## Progress Calculation

When project milestones exist, overall progress is the percentage of completed milestones. If no milestones exist, progress falls back to completed tasks divided by total tasks. Empty datasets report `0`.

## Inventory Concurrency

Inventory approval is guarded by:

- An atomic MongoDB conditional stock update requiring `quantity - reserved >= requested quantity`
- A conditional material-request transition from `PENDING`
- A unique stock-movement idempotency key
- Compensation of reserved stock if the request transition loses a concurrency race

Two approvals cannot reserve the same pending request. Only one request can consume the remaining stock.

## Approval Workflows

Material requests, invoices, and milestones support pending/final states and approval history. Rejected material requests do not reserve inventory. A duplicate or already-final decision is rejected.

## Real-Time Events

Socket clients join authorized organization, user, and project rooms. Contractors join only assigned project rooms. Project Managers join team project rooms; Site Engineers join project rooms for projects containing their assigned tasks; Super Admin joins all project rooms.

Events include task creation/status/comments, project updates, notifications, and activity updates. Clients refetch authorized data after reconnect.

## Testing

```bash
npm test
npm run build
npm run lint
docker compose config
```

The backend Vitest suite includes health, authentication, authorization, organization isolation, task dependencies, invoice, seed, and inventory scenario checks. Database-dependent tests should use a real MongoDB integration environment for final concurrency verification.

## Seed Requirements

The destructive demo seed creates:

- 3 organizations
- More than 20 users
- 10 projects
- 100 tasks
- 20 contractor profiles
- 50 materials
- 30 material approval requests

## Demo Recording

Record login, role navigation, project filtering, Kanban drag/status changes, milestone/invoice/material approvals, inventory concurrency behavior, document upload/download, and logout.

## Known Limitations

- Real email delivery for password reset is not configured; development resets use a simulated OTP flow.
- MongoDB integration/concurrency tests require a reachable MongoDB or replica set; they should not rely only on mocks.
- Browser interaction and visual behavior require manual verification.
