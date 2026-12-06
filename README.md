# Rockfort Construction Management Platform

## Setup

1. `npm install --prefix rockfort_backend`
2. `npm install --prefix rockfort_frontend`
3. Copy `rockfort_backend/.env.example` to `rockfort_backend/.env.development`
4. Set `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL`, `PORT`, and `SEED_PASSWORD`
5. Copy `rockfort_frontend/.env.example` to `rockfort_frontend/.env.local`
6. `npm run seed`
7. `npm run dev:backend`
8. `npm run dev:frontend`

Docker setup: `docker compose up --build`

## Test logins

Run the destructive demo seeder once against disposable local data. The configured `SEED_PASSWORD` is used for every seeded user.

- Super Admin: `superadmin@rockfort.local`
- Rockfort North Organization Admin: `user1@rockfort.local`
- Rockfort North Project Manager: `user3@rockfort.local`
- Rockfort North Site Engineer: `user5@rockfort.local`
- Rockfort North Contractor: `user7@rockfort.local`
- Rockfort North Sub Organization Admin: `user25@rockfort.local`

## Verification

- `npm test`
- `npm run build`
- `npm run lint`

## Architecture

The backend uses Express, TypeScript, Mongoose, JWT authentication, and Socket.IO. The frontend uses React and Vite. DBC classes implement organization-scoped database operations; controllers validate HTTP input and routes enforce role permissions.

## Decisions

- MongoDB was selected for fast local setup and embedded approval history.
- Atomic MongoDB conditional updates protect inventory reservations.
- Unique organization/idempotency indexes prevent duplicate expense, request, and stock records.
- Password reset OTP delivery is simulated in development until real email infrastructure is configured.
- A separate Sub Organization Admin role provides delegated organization administration.
- Project milestone, invoice, and material approval decisions are stored with reviewer comments and timestamps.
