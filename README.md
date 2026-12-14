# Agenvy API, slice 1
## Run (Node 22, PostgreSQL 16)
    cp .env.example .env        # fill in; JWT_SECRET: openssl rand -hex 32
    set -a; . ./.env; set +a
    npm install
    npx prisma generate
    npx prisma migrate deploy
    npm run build && npm run seed && npm start
`npm test` runs end-to-end checks. Use an EMPTY test database only: it creates records and expects none.

## API (Bearer token except login and refresh)
| Method and path | Purpose |
|---|---|
| POST /auth/login `{email,password}` | Access token (15 min) and refresh token (7 days) |
| POST /auth/refresh `{refreshToken}` | Rotate tokens |
| POST /auth/logout | End this device's session |
| POST /users `{name,email,password,role}` | Super Admin only |
| POST /leads | clientName, phone (Indian mobile), source, service, expectedValue; optional companyName, email, location, assigneeId, followUpAt, remarks |
| GET /leads?status=&q=&page= | 25 per page |
| GET /leads/:id | Lead with history |
| PATCH /leads/:id/status `{status}` | Next pipeline stage, or LOST |
| POST /leads/:id/convert | NEGOTIATION to client |
| GET /dashboard | Lead, client and pipeline figures; month boundary in IST |

## Access
Leads and dashboard: Super Admin, Management, Sales Manager (all records); Sales Executive (own only). Other roles are refused.

## Before production
Serve behind HTTPS, set up and test database backups, and keep secrets out of source control. Deactivate a user by setting `User.active=false`.

## Not built yet
Web and mobile apps, departments and branches, lead edit/reassign/import/export, email duplicate detection, targets, other department workflows, finance, reports, automation, notifications, file storage, Redis, cloud deployment.
