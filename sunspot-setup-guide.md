# SunSpot — Vercel + Supabase Setup Guide

## What you'll need
- A free [Supabase](https://supabase.com) account
- A free [Vercel](https://vercel.com) account
- [Node.js](https://nodejs.org) installed locally (v18+)
- Git

---

## Step 1 — Create the Supabase project

1. Go to https://supabase.com → New Project
2. Name it `sunspot`, choose a region close to your target hotels
3. Wait for it to provision (~1 min)
4. Go to **SQL Editor** → paste the entire contents of `sunspot-supabase-setup.sql` → Run
5. Go to **Database → Replication** → enable the `loungers` table for real-time
6. Go to **Settings → API** → copy:
   - `Project URL`  (looks like `https://xxxx.supabase.co`)
   - `anon public` key

---

## Step 2 — Create the Vite + React project locally

```bash
npm create vite@latest sunspot -- --template react
cd sunspot
npm install
npm install @supabase/supabase-js qrcode.react
```

Replace `src/App.jsx` with the contents of `sunspot-app.jsx`.

Create a `.env.local` file in the project root:
```
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

Test locally:
```bash
npm run dev
```
Open http://localhost:5173 — the banner should say "Live" not "Demo".

---

## Step 3 — Deploy to Vercel

```bash
npm install -g vercel
vercel login
vercel
```

When prompted:
- Set up and deploy: **Y**
- Which scope: your account
- Link to existing project: **N**
- Project name: `sunspot`
- Directory: `.` (current)
- Override settings: **N**

Then add environment variables in Vercel:
```bash
vercel env add VITE_SUPABASE_URL
vercel env add VITE_SUPABASE_ANON_KEY
```
Paste your values when prompted. Then redeploy:
```bash
vercel --prod
```

Your app is live at `https://sunspot.vercel.app` (or your custom domain).

---

## Step 4 — Set up QR code routing (optional but recommended)

The QR codes encode URLs like:
`https://your-app.vercel.app/claim/grand-azul/7`

To handle these deep links, add a `vercel.json` to the project root:

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/" }]
}
```

Then in `App.jsx`, read the URL path on load to auto-open the claim flow:

```js
// Add inside App() component:
useEffect(() => {
  const path = window.location.pathname; // e.g. /claim/grand-azul/7
  const match = path.match(/^\/claim\/[\w-]+\/(\d+)$/);
  if (match) {
    setView("guest");
    // pass lounger number as initial state — guest app picks it up
  }
}, []);
```

This means a guest scanning the QR code goes straight into the claim flow for that exact lounger — no browsing required.

---

## Step 5 — Print QR codes for loungers

1. Open the Hotel Dashboard → **Print QR Codes**
2. Ctrl+P / Cmd+P → enable "Background graphics"
3. Print on card stock, laminate, attach to each lounger
   - Velcro strip works well on fabric/metal lounger frames
   - Cable tie for fixed sunbeds

---

## Multi-hotel setup

To add a second hotel:
1. Insert a new row into `hotels` with a unique `slug`
2. Run the lounger seed loop for that hotel's ID
3. Deploy a second Vercel project (or use path routing) with `HOTEL_SLUG` set to the new slug
4. Each hotel gets its own branded instance — same Supabase project, same "Powered by SunSpot" attribution

---

## Production hardening checklist (before real guests)

- [ ] Tighten Supabase RLS policies: authenticate hotel staff separately from guests
- [ ] Add rate limiting on claim endpoint (prevent one room claiming 20 loungers)
- [ ] Implement the max-per-room check server-side (currently UI-only)
- [ ] Set up a Supabase Edge Function for auto-release (cron job checks `nudge_sent_at` + grace period)
- [ ] Add SMS/push notification for nudges (Twilio or Expo Push)
- [ ] Custom domain + hotel branding colours via Supabase config
- [ ] GDPR: don't store guest names, only room numbers; delete events >30 days

---

## Auto-release Edge Function (Supabase)

Create in Supabase → Edge Functions → New Function named `auto-release`:

```typescript
// Runs on a cron schedule — set in Supabase dashboard
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

Deno.serve(async () => {
  const now = new Date();

  // 1. Send nudges to loungers away > max_away_minutes
  const { data: hotels } = await supabase.from("hotels").select("*");
  for (const hotel of hotels ?? []) {
    const cutoff = new Date(now.getTime() - hotel.max_away_minutes * 60000);
    await supabase.from("loungers")
      .update({ status: "nudged", nudge_sent_at: now.toISOString() })
      .eq("hotel_id", hotel.id)
      .eq("status", "away")
      .lt("away_since", cutoff.toISOString())
      .is("nudge_sent_at", null);

    // 2. Auto-release loungers nudged > grace_minutes ago with no response
    const graceCutoff = new Date(now.getTime() - hotel.grace_minutes * 60000);
    await supabase.from("loungers")
      .update({ status: "free", guest_room: null, claimed_at: null, away_since: null, nudge_sent_at: null })
      .eq("hotel_id", hotel.id)
      .eq("status", "nudged")
      .lt("nudge_sent_at", graceCutoff.toISOString());
  }

  return new Response("OK");
});
```

Set a cron trigger: `*/2 * * * *` (every 2 minutes).
