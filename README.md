# Restaurant Orders

Table ordering for a small restaurant. Guests order from their table, choosing sizes and extras.
The kitchen works the tickets on a live display, and the manager can mark dishes sold out and check
the day's sales.

## Features

- Guest menu grouped by category, with modifiers: required single choice (size, doneness, side)
  and optional extras with a limit
- Cart kept in the browser, checkout to a table number (`/?table=12` fills it in from a QR code)
- Order status page that updates live while the kitchen works on the order
- Kitchen display with `NEW -> COOKING -> READY -> SERVED` columns and wait timers per ticket,
  amber after 10 minutes and red after 20
- Live updates over Server-Sent Events fed by Redis pub/sub, so every screen sees every change
- Daily ticket numbers (`#1`, `#2`, ...) from a Redis counter
- Admin: sold-out switch per menu item, daily sales summary with hourly revenue, top items and
  categories
- Money stored and calculated in integer cents; prices are calculated again on the server at checkout

## Demo screenshot

<img width="1440" alt="Restaurant Orders screenshot" src="docs/screenshot.png" />

## Stack

- Next.js 15 (App Router), React 19, TypeScript
- PostgreSQL + Prisma
- Redis (ioredis): pub/sub for order events, ticket counters, menu cache
- Zod for request validation
- Tailwind CSS 4, Biome

## Setup

```bash
cp .env.example .env
docker compose up -d
npm install
npm run db:migrate
npm run db:seed
npm run dev              # app on http://localhost:3000
```

Pages: `/` guest menu, `/kitchen` kitchen display, `/admin` sales, `/admin/menu` availability.

The seed loads a menu of 24 dishes and a week of orders up to 9 December 2026. On that day, eight
tickets are still in the kitchen. Use the date picker on `/admin` to browse the seeded days.

## Environment

| Variable        | Default                                                               | Description                        |
| --------------- | --------------------------------------------------------------------- | ---------------------------------- |
| `DATABASE_URL`  | `postgresql://restaurant:restaurant@localhost:5432/restaurant_orders` | Postgres connection string         |
| `REDIS_URL`     | `redis://localhost:6379`                                              | Redis for pub/sub, counters, cache |
| `POSTGRES_PORT` | `5432`                                                                | Host port published by compose     |
| `REDIS_PORT`    | `6379`                                                                | Host port published by compose     |

## Order flow

```
NEW ──> COOKING ──> READY ──> SERVED
 │  <──         <──
 └──> CANCELLED
```

- A ticket can step one column back if it was moved by mistake (`COOKING -> NEW`, `READY -> COOKING`)
- Only new orders can be cancelled; `SERVED` and `CANCELLED` are final
- Each step records its time (`cookingAt`, `readyAt`, `servedAt`, `cancelledAt`). A step back
  clears the time again
- Status updates only go through if the order is still in the status the screen saw. If two
  screens tap at the same moment, the second one gets `409 STATUS_CONFLICT` and reloads

## Live updates

Every created or updated order is published as JSON to the Redis channel `orders:events`.
`GET /api/orders/stream` opens a separate Redis subscriber for each client and forwards events
as SSE `order` frames, with a heartbeat comment every 20 seconds. The kitchen display listens to
everything. The guest page passes `?orderId=` and only gets its own order. After a lost
connection, the browser reconnects and the page loads the current state again, so no change is
missed.

## Pricing

Line price = item base price + the price change of each chosen option, times quantity. The total
the cart shows is only a preview. At checkout the server loads the items again and checks the
options. It rejects options that belong to another item (`INVALID_OPTION`), missing required
choices (`OPTION_REQUIRED`), too many extras (`TOO_MANY_OPTIONS`) and sold-out items
(`ITEM_UNAVAILABLE`). Item names and prices are copied into the order, so later menu edits do
not change past receipts.

## Redis keys

| Key                          | Type    | Purpose                                                                                                   |
| ---------------------------- | ------- | --------------------------------------------------------------------------------------------------------- |
| `orders:events`              | channel | Order created/updated events for SSE streams                                                              |
| `orders:ticket:<YYYY-MM-DD>` | string  | Daily ticket counter (`INCR`), 48 h TTL; if missing, it starts from the highest ticket number in Postgres |
| `menu:v1`                    | string  | Cached guest menu JSON, 60 s TTL, cleared on availability change                                          |

## API

| Method | Path                        | Body / query                                                           |
| ------ | --------------------------- | ---------------------------------------------------------------------- |
| GET    | `/api/menu`                 | -                                                                      |
| POST   | `/api/orders`               | `{ tableNumber, note?, items: [{ menuItemId, quantity, optionIds }] }` |
| GET    | `/api/orders`               | - (open tickets plus the 8 most recently served)                       |
| GET    | `/api/orders/:id`           | -                                                                      |
| PATCH  | `/api/orders/:id/status`    | `{ status: "COOKING" \| "READY" \| "SERVED" \| "NEW" \| "CANCELLED" }` |
| GET    | `/api/orders/stream`        | `?orderId=` optional, `text/event-stream`                              |
| PATCH  | `/api/admin/menu-items/:id` | `{ available: boolean }`                                               |
| GET    | `/api/admin/sales`          | `?date=YYYY-MM-DD` (default today)                                     |

Errors come back as `{ error: { code, message } }`. Codes: `VALIDATION_ERROR`, `INVALID_JSON`,
`NOT_FOUND`, `ITEM_UNAVAILABLE`, `INVALID_OPTION`, `OPTION_REQUIRED`, `TOO_MANY_OPTIONS`,
`INVALID_TRANSITION`, `STATUS_CONFLICT`.

Revenue counts every order of the day except cancelled ones. A service day is the server's
local calendar day. Admin pages have no login and are meant for the restaurant's internal network.

## Project structure

```
prisma/
  schema.prisma          menu, modifiers, orders
  menu.ts                demo menu
  seed.ts                menu + a week of orders
src/
  app/                   pages and API routes
  components/
    menu/                menu, modifier dialog, cart
    kitchen/             board and ticket card
    orders/              guest status tracker
    admin/               tabs, availability switch
  hooks/                 useNow, useOrderStream
  lib/
    orders.ts            create, load, change status
    pricing.ts           server-side line pricing
    workflow.ts          allowed transitions and timestamps
    events.ts            Redis publish
    tickets.ts           daily ticket counter
    menu.ts              menu queries and cache
    sales.ts             daily summary
```
