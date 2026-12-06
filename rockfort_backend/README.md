# Rockfort Backend

Run from the project root:

- Development server: `npm run dev:backend`
- Build: `npm run build --prefix rockfort_backend`
- Start built server: `npm run start --prefix rockfort_backend`
- Tests: `npm run test --prefix rockfort_backend`
- Seed demo users: `npm run seed --prefix rockfort_backend`

The API runs at `http://localhost:5000`; its health endpoint is `http://localhost:5000/api/health`.

## Local demo accounts

If `.env.development` does not exist, create it from `.env.example`; otherwise merge the needed values without overwriting existing settings. Configure `MONGODB_URI` and set `SEED_PASSWORD=RockfortDemo2026!` for local testing. The seed command deletes existing organizations, users, projects, tasks, contractors, materials, and material requests before inserting demo data. Do not run it against data you need to keep.

All seeded users use the password configured as `SEED_PASSWORD`. The default local demo password is `RockfortDemo2026!`.

Sub Organization Admins have organization-scoped administration access. Only a Super Admin or the organization's Organization Admin can assign this role; an Organization Admin account itself is created during organization signup.

| Role | Email |
| --- | --- |
| Super Admin | `superadmin@rockfort.local` |
| Organization Admin (Rockfort North) | `user1@rockfort.local` |
| Project Manager (Rockfort North) | `user3@rockfort.local` |
| Site Engineer (Rockfort North) | `user5@rockfort.local` |
| Contractor (Rockfort North) | `user7@rockfort.local` |
| Organization Admin (Rockfort South) | `user9@rockfort.local` |
| Project Manager (Rockfort South) | `user11@rockfort.local` |
| Site Engineer (Rockfort South) | `user13@rockfort.local` |
| Contractor (Rockfort South) | `user15@rockfort.local` |
| Organization Admin (Rockfort Metro) | `user17@rockfort.local` |
| Project Manager (Rockfort Metro) | `user19@rockfort.local` |
| Site Engineer (Rockfort Metro) | `user21@rockfort.local` |
| Contractor (Rockfort Metro) | `user23@rockfort.local` |
| Sub Organization Admin (Rockfort North) | `user25@rockfort.local` |
| Sub Organization Admin (Rockfort South) | `user27@rockfort.local` |
| Sub Organization Admin (Rockfort Metro) | `user29@rockfort.local` |

Run `npm run seed --prefix rockfort_backend`, then start the backend and frontend with `npm run dev:backend` and `npm run dev:frontend`. These demo credentials are for local development only.

## Demo password reset

On the login page, select **Forgot password?** and enter a registered email. In development and test environments the API returns a six-digit demo OTP, which is shown in the UI and expires after 10 minutes. The OTP is stored as a hash and can only be used once. Production does not return demo OTPs; password reset returns `503` until real email delivery is configured.
