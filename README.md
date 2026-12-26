# UI Finder

A personal shelf for UI skills, YouTube Shorts, references and tools.

- Next.js 16 + Tailwind CSS v4 + shadcn/ui
- Neon Postgres for saved finds
- No sign-in, no passcode, no commit step

## How it works

Changes save straight to Neon through API routes. You do not need a commit
or redeploy to add a find, edit a note, change a status or delete an item.

The `finds` table creates itself on the first request. The only setup is
connecting a Neon database.

The shelf starts with 27 UI and portfolio resources. They are seeded once,
only when the database (or local preview file) has no starter marker yet.
Existing finds and URLs are left alone. Deleting the starter finds does not
bring them back.

## Local development

```bash
npm install
npm run dev
```

Without `DATABASE_URL`, `npm run dev` saves to `.data/finds.local.json`
(ignored by git), so the shelf works offline.

To use Neon locally, copy `.env.example` to `.env.local` and paste your
pooled connection string.

## Deploy on Vercel

1. Push this project to a Git repository and import it in Vercel.
2. In the Vercel project, open **Storage** (or the Marketplace), add
   **Neon**, and connect the database to the project. Vercel sets
   `DATABASE_URL`.
3. Redeploy and open the site. The table appears on the first visit.

If you use Neon directly instead of the Vercel integration, paste its pooled
connection string as `DATABASE_URL`. The schema is:

```sql
CREATE TABLE IF NOT EXISTS finds (
  id uuid PRIMARY KEY,
  url text NOT NULL,
  title text NOT NULL,
  note text NOT NULL DEFAULT '',
  type text NOT NULL CHECK (type IN ('skill', 'short', 'reference', 'tool')),
  category text NOT NULL DEFAULT 'other' CHECK (category IN ('hero', 'theme', 'components', 'animation', 'effects', 'inspiration', 'other')),
  status text NOT NULL CHECK (status IN ('to-try', 'trying', 'tried')),
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS finds_created_at_idx ON finds (created_at DESC);
```

## Notes

- Every find has a category: Hero, Themes, Components, Animation, Effects,
  Inspiration or Other. Use the category pills above the shelf to show only
  one kind. An existing Neon table gets the new `category` column
  automatically on the next request.
- The site is open: anyone with the URL can add, edit and delete finds.
- The starter list lives in `lib/starter-finds.ts`. Edit it there before first
  deploy if you want different starter items. After seeding, the database is
  the source of truth.
- YouTube links get a thumbnail from YouTube directly. When you save a
  YouTube link without a title, the app uses the video title from YouTube.
  Other links get a colored monogram based on the site name.
- The local preview uses `DATABASE_URL` when it is set. On Vercel, Neon is
  always required.
