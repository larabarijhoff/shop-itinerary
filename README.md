# shop-itinerary

Personal shopping itinerary for international trips. Single-user Next.js app deployed to Vercel.

## Stack

- Next.js 16 (App Router, Turbopack)
- Tailwind CSS v4 + shadcn/ui (dark mode by default)
- Neon Postgres (Vercel Marketplace) + Drizzle ORM
- Vercel Blob (product screenshots)
- Claude (vision) via Vercel AI Gateway for screenshot → product fields extraction

## Local setup

```powershell
npm install
vercel env pull .env.local   # pulls DATABASE_URL, BLOB_READ_WRITE_TOKEN
npm run db:push              # apply schema to Neon
npm run db:seed              # insert default categories + stores
npm run dev
```

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Local dev server |
| `npm run build` | Production build |
| `npm run db:push` | Apply Drizzle schema to the linked Neon database |
| `npm run db:seed` | Insert default categories and stores |
| `npm run db:studio` | Drizzle Studio (browse DB) |
