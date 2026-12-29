# shop-itinerary

A small personal shopping itinerary I built for trips abroad: drop a screenshot of a product page, a checkout, or even a plain-text wishlist, and the app extracts the items, prices, and store using Claude vision — then organises everything by category, store, and order-by date so I can plan the trip.

Single-user Next.js app deployed to Vercel.

## Stack

- **Next.js 16** (App Router, Turbopack, React 19)
- **Tailwind CSS v4** + **shadcn/ui** (dark mode by default)
- **Neon Postgres** (Vercel Marketplace) + **Drizzle ORM**
- **Vercel Blob** for product screenshots
- **Vercel AI Gateway** + **Claude Haiku 4.5** for screenshot → structured-product extraction
- **Zod** to validate what the create, update and join actions receive

## What's interesting

- **AI screenshot extraction** (`src/ai/extract-product.ts`). One screenshot can be a single product page, a multi-line checkout, or an iPhone Notes wishlist — the model classifies it into one of three shapes and returns a normalised list of items via `generateObject` + a Zod schema. Categories and stores from the DB are injected into the prompt so the model can match against the user's actual taxonomy.
- **Items / orders / split** (`src/app/actions.ts`). One product, an "order" (parent + N children sharing store and shipping), or "N separate items sharing some shared fields" are handled by the same `createProduct` / `updateProduct` actions, with the routing decided by `items.length` and a `separate` boolean.
- **Join existing order**. When adding new items, the UI can attach them to an existing standalone product — converting it on the fly into a parent + children pair without losing the original screenshot or store.

## Auth

Auth is intentionally minimal: one shared password in `SHOP_PASSWORD`, set via Vercel env. The proxy (`src/proxy.ts`) gates every route except `/login`; the login route compares passwords with `crypto.timingSafeEqual` and issues an HTTP-only cookie containing `sha256(SHOP_PASSWORD)`. Token validation is also timing-safe. It's enough for a single-user app — no user table, no sessions, no recovery flow.

## Project structure

```
src/
  ai/extract-product.ts     # Claude vision + Zod schema for screenshot extraction
  app/
    actions.ts              # Server actions: createProduct, updateProduct, joinExistingOrder, extractFromScreenshot, toggle, delete
    api/login/route.ts      # Password check, sets auth cookie
    login/page.tsx          # Login form
    page.tsx                # Home — list + add button
  components/               # ProductList, ProductCard, ProductSheet, AddProductButton, ScreenshotUploader
    ui/                     # shadcn components
  db/
    schema.ts               # categories, stores, products (parent/child via parentId), enums
    queries.ts              # Read-side
    seed.ts                 # Default categories + popular stores
  lib/
    auth.ts                 # Password comparison + cookie token
    safe-redirect.ts        # Keeps the post-login redirect inside the site
  proxy.ts                  # Auth proxy (runs before every request)
```

## Local setup

```powershell
npm install
vercel env pull .env.local   # pulls DATABASE_URL, BLOB_READ_WRITE_TOKEN, SHOP_PASSWORD
npm run db:push              # apply schema to Neon
npm run db:seed              # insert default categories + stores
npm run dev
```

See `.env.local.example` for the required env vars.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Local dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run db:push` | Apply Drizzle schema to the linked Neon database |
| `npm run db:seed` | Insert default categories and stores |
| `npm run db:generate` | Generate a SQL migration from schema changes |
| `npm run db:migrate` | Apply pending migrations |
| `npm run db:studio` | Drizzle Studio (browse DB) |
