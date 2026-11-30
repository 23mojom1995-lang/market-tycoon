# MARKET TYCOON — MVP 0.1

Telegram Mini App starter for a persistent player economy with seasonal competition.
Stack: React + Vite, Node.js + Express, Prisma + PostgreSQL.

## Included in MVP 0.1
- Telegram WebApp initialization and server-side `initData` verification
- Player profile and company creation
- Server-owned virtual wallet and immutable transaction ledger
- Starter inventory and product catalog
- Player-to-player marketplace: sell listings, buy listings, atomic purchase
- Persistent world state and seasonal leaderboard foundation
- Basic responsive dark UI

## Requirements
- Node.js 20+
- PostgreSQL 15+
- Telegram bot created with `@BotFather`
- HTTPS hosting for Telegram Mini App

## Run locally
1. Copy `.env.example` to `.env` in `server/`, set `DATABASE_URL` and `BOT_TOKEN`.
2. From `server/`:
   ```bash
   npm install
   npx prisma generate
   npx prisma migrate dev --name init
   npm run dev
   ```
3. From `web/`:
   ```bash
   npm install
   cp .env.example .env
   npm run dev
   ```
4. Open `http://localhost:5173`. For local browser preview, set `VITE_DEMO_MODE=true`.
   Telegram authentication is required when demo mode is off.

## Telegram setup
- In `@BotFather`, create a bot and configure its Menu Button / Mini App URL.
- Set `BOT_TOKEN` on the server. Never expose it in frontend variables.
- Deploy the frontend on HTTPS and set `VITE_API_URL` to the backend HTTPS URL.
- Configure CORS `WEB_ORIGIN` to the exact frontend origin.
- Do not use demo mode in production.

## Economy rules in this prototype
- Starting wallet: 50,000 MT (fictional game currency).
- First company: free.
- Listings reserve inventory when created.
- Buying a listing transfers the goods and money in one database transaction.
- Marketplace fee: 2% of the sale price, burned from circulation.
- No real-money deposits, withdrawals, prizes, or cash value.

## Important production work still required
This is a runnable foundation, not a finished live service. Before public launch add:
- rate limiting, structured logs, monitoring, backups and migrations pipeline
- admin panel with audited economy controls
- anti-bot / abuse detection and dispute workflow
- idempotency keys for every financial action
- full contract, production, logistics and tax engines
- load testing and security review
- privacy policy, terms, moderation and age/legal review for target markets

## Project layout
- `server/` Express API, Telegram auth, Prisma schema
- `web/` React Mini App UI
