# Matru Sevana – Maternal & Child Health Connect

Next.js 14 (App Router) + Node.js API routes. Working mothers keep pregnancy and baby health records,
get clinic reminders, and message their midwife.

## Run in VS Code
```bash
npm install
cp .env.local.example .env.local   # set MIDWIFE_CODE
npm run dev                        # http://localhost:3000
```
- Users log in with email + password. Mothers register freely. Midwives need the `MIDWIFE_CODE` from `.env.local`.
- Data is stored in `data/db.json` (swap `lib/db.js` for PostgreSQL/MongoDB in production).

## Deploy as a demo (Vercel + Upstash Redis)
Set env vars `MIDWIFE_CODES=demo-midwife`, `DEMO_MODE=true`, `NEXT_PUBLIC_DEMO_CODE=demo-midwife`, and add an Upstash Redis database from the Vercel Marketplace.
Demo only: do not store real health data.

## Structure
- `app/page.js` – UI (login, profile, clinic visits, records, chat)
- `app/api/auth` – register / login / logout (scrypt hashed passwords, httpOnly cookie)
- `app/api/data` – profile, appointments, records, messages (mothers see only their own data)
- `app/api/mothers` – midwife's mother list

## Next steps
SMS reminders (Twilio/Dialog), real database, growth charts, vaccine schedule, Sinhala/Tamil UI, HTTPS + audit logs.
