# Coy — Discover tab

A standalone app for the Coy SDE intern assignment (Part B). It has a bottom tab bar with a blank
**Home** tab and a **Discover** tab. In Discover you swipe through profiles one at a time, see
"It's a match!" when a like is mutual, and switch to a **Matches** list. There is one logged-in
user and no auth, as the brief allows.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS · Motion · Drizzle ORM on libSQL
(a local SQLite file) · Zod · Vitest.

## Run it

Tested from a fresh clone in a new folder, on Windows 11 with Node 24.13.0.

```bash
git clone <this repo> coy-discover
cd coy-discover
npm ci
npm run db:reset      # creates local.db, applies the migration, loads the seed data
npm run dev           # http://localhost:3000/discover
```

| Command | What it does |
|---|---|
| `npm test` | Runs all tests (Vitest) |
| `npm run build` then `npx next start` | Production build and server |
| `npm run db:reset` | Resets the database to the seed data. Safe while the server is running |
| `npm run lint` | ESLint |

The database is `local.db` in the project folder. Set `DATABASE_URL` to use another libSQL URL.

**On a phone over Wi-Fi:** run `npm run build`, then `npx next start -H 0.0.0.0`. On the phone,
using the same network, open `http://<this computer's IP>:3000/discover` (`ipconfig` shows the
IPv4 address on Windows). If Windows asks, allow Node.js on private networks. Use the production
server, not `npm run dev`: the dev server blocks some development-only requests from other hosts
unless they're listed in `allowedDevOrigins`.

**Seed data:** 32 profiles plus the logged-in user (id 1). Liking any of these makes a match,
because they've already liked the user: Diya, Vihaan, Rohan, Myra, Anika, Atharv, Yash and Aisha.
Four other profiles have already passed on the user.

## API

The handlers live under `/api`. The brief's paths `/feed`, `/swipe` and `/matches` are rewrites
to the same handlers, so both forms work. Responses are JSON with `Cache-Control: no-store`.
Swipes and matches are stored in SQLite, so they survive reloads and server restarts.

### `GET /feed`

Profiles the user hasn't swiped on yet, ordered by id.

```json
{
  "profiles": [
    {
      "id": 2,
      "name": "Aarav",
      "age": 23,
      "photoUrl": "https://randomuser.me/api/portraits/men/11.jpg",
      "bio": "Weekend trekker, weekday coder. Will trade chai for trail recommendations.",
      "location": "IIT Bombay",
      "interests": ["Trekking", "Coding", "Chai"]
    }
  ]
}
```

### `POST /swipe`

Body: `{ "profileId": number, "action": "like" | "pass" }`

```bash
curl -X POST localhost:3000/swipe -H 'content-type: application/json' \
  -d '{"profileId":2,"action":"like"}'
```

| Case | Status | Body |
|---|---|---|
| Saved, no match (every pass, and a like on someone who hasn't liked you) | 200 | `{"matched":false}` |
| Like completes a mutual match | 200 | `{"matched":true,"profile":{"id":3,"name":"Diya",…}}` |
| Already swiped this profile | 409 | `{"error":"You have already swiped on this profile."}` |
| Swiping on yourself | 400 | `{"error":"You can't swipe on yourself."}` |
| Unknown profile id | 404 | `{"error":"Profile not found."}` |
| Malformed body (bad JSON, wrong types, unknown action, extra fields) | 400 | `{"error":"Invalid request body."}` |

### `GET /matches`

Mutual matches only, newest first.

```json
{
  "matches": [
    {
      "profile": { "id": 3, "name": "Diya", "age": 21, "…": "…" },
      "matchedAt": "2026-12-04T10:49:40.000Z"
    }
  ]
}
```

## Privacy rules

Coy's core promise: **never reveal who liked the user unless it's mutual.** Most API tests below
call the real route handlers and compare whole responses: status, headers and body text.

| # | Rule | Tests that prove it |
|---|---|---|
| 1 | No API returns, counts or hints at who liked the user. No "likes you" or debug endpoint exists | `routing.test.ts`: *exposes exactly the three brief endpoints and nothing else*. `api.test.ts`: *is empty at the start even though some profiles already liked the user* |
| 2 | The feed ignores inbound likes: same profiles, same order | `api.test.ts`: *keeps the same contents and order when inbound likes change* (removing all, everyone liking, everyone passing) and *… mid-deck* |
| 3 | A swipe response only reveals a mutual match. Every pass, and every non-matching like, returns the identical `{"matched":false}` | `api.test.ts`: *gives identical like responses for "they passed" and "no swipe yet"* (every profile that hasn't liked the user) and *gives identical pass responses for liked, passed and no inbound swipe* (every seeded profile) |
| 4 | Errors don't leak. Error bodies are fixed strings, and a repeat swipe gets the same 409 whatever the other person did | `api.test.ts`: *gives identical repeat-swipe errors whatever the other person did*, plus the self-swipe, unknown-id and 12 malformed-body tests |
| 5 | Matches are mutual likes only, never a one-way like in either direction | `api.test.ts`: *lists mutual likes only, with public fields only*. `discover.test.ts`: *lists only mutual likes, never one-way likes in either direction* |
| 6 | Profiles leave the server through one serializer with public fields only | `api.test.ts`: *returns public fields only, with no cache*, *returns the matched profile (public fields only) …*, and the matches test in rule 5 |
| 7 | No logging of swipes | `api.test.ts` fails any test where the API writes to the console. This covers the API code only |
| 8 | The user can't swipe on themselves and never appears in their own feed or matches | `api.test.ts`: *rejects a self-swipe* and both *never includes the logged-in user* tests |
| UI | The match screen appears only when the response said `matched: true` | `deck-state.test.ts`: *shows the match screen only when the response said matched* and *never shows the match screen for outcome …*. `api-client.test.ts`: *maps a match only from an explicit matched: true with a profile* |

`client-boundary.test.ts` checks that client code never imports from `src/server` or `src/db`.

## Why a swipe is one batched write

A swipe is saved with one `db.batch` of two statements, which succeed or fail together:

1. Insert the swipe with `ON CONFLICT DO NOTHING RETURNING`. The `(swiper, target)` primary key
   means a repeat or simultaneous duplicate inserts nothing, and the API answers 409.
2. For a like, insert the match row **only if** both like rows exist (`ON CONFLICT DO NOTHING
   RETURNING`). `matched` is true only when this batch actually inserted that row, so a pair
   produces at most one match.

The first version used an interactive transaction, with an `await` between statements, that held
the write lock the whole time. When two database clients sent the same swipe at once, the second
failed with `SQLITE_BUSY`, which the API returns as a 500 instead of a clean 409. A batch holds
the lock only while it runs, and correctness rests on the database constraints, not on any lock
inside the server process.

`src/server/two-client-race.test.ts` guards this. It uses two separate clients on one database
file, standing in for two server instances, and races a mutual like, a one-way like, and a like
against a pass, 50 times each. It expects no errors, one swipe, and at most one match. With the
old transaction code temporarily swapped back in, it failed repeatedly with `SQLITE_BUSY` in all
three scenarios.

## Known limits

- **Turso is untested.** All testing used local SQLite files. The app can't connect to Turso yet:
  `createDb` passes only a URL, not an auth token. Unverified on Turso:
  - whether simultaneous batches from different instances wait for each other or fail;
  - batch all-or-nothing behaviour over the network;
  - support for `INSERT … SELECT … ON CONFLICT DO NOTHING RETURNING`;
  - foreign key enforcement;
  - reads from replicas, which could briefly show an already-swiped profile again;
  - running migrations.

  The 5-second busy timeout only applies to local files.
- **True parallel writes were checked only once.** The committed race test runs both clients in
  one Node process. There, libSQL runs each local batch start to finish without pausing, so two
  batches never actually overlap. A separate check with two real Node processes ran 600 races
  with no errors and no duplicate swipes or matches, but it was a one-off and **is not a
  committed test**.
- **Lost responses.** If the server saved a swipe but the response never arrived, the UI treats
  it as an error and brings the card back. Retrying gets a 409, so the UI moves on and refreshes
  Matches. The match then appears in Matches, but without the "It's a match!" screen.
- **UI testing was manual.** The UI's state logic and API client have unit tests, but there are
  no automated component or browser tests.
  - **On a phone over Wi-Fi**, these were checked: swiping, the like and pass buttons, the match
    screen, the Matches list, a short drag snapping back, persistence after a reload, and the
    empty state.
  - **In desktop Chrome with a mouse**, these were also checked: the 409 path, network and server
    errors, blocking double clicks, and the loading and error states. None of these was checked
    on a phone.
  - Nothing is claimed about animation smoothness or about specific phones or browsers.
- **Photos need internet.** The seed photos are 128px placeholders from randomuser.me, so the card
  shows a blurred backdrop behind a small, sharp portrait.
- **Dependency audit.** `npm audit` reports 4 moderate issues in development-only tooling
  (`drizzle-kit`'s bundled esbuild). `npm audit --omit=dev` reports none.
- **Single user.** The user is hard-coded as id 1 with no auth, as the brief allows. Two different
  users liking each other at the same moment isn't tested.
