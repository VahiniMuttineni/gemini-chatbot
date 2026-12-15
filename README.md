# Gemini Chatbot

A full-stack AI chatbot web application built with **Next.js 15 (App Router)**, **Vercel AI SDK**, **Google Gemini**, **PostgreSQL (Drizzle ORM)**, and **NextAuth**.

---

## What It Does

- **General-Purpose Conversational AI**: Streams responses in real time from Google Gemini (`streamText` on the server + `useChat` on the client) with full Markdown rendering.
- **Chat UI**: Human messages aligned on the right and assistant responses on the left, with light/dark theme switching.
- **File Uploads & Multimodal Input**: Supports attaching **JPEG**, **PNG**, and **PDF** files (up to 5 MB) so Gemini can read images and documents directly. Uses Vercel Blob when configured or automatically falls back to base64 `data:` URLs locally.
- **Interactive Tools & Generative UI**:
  - **Weather**: Fetches current weather and forecasts from Open-Meteo (`getWeather`).
  - **Flight Assistant Flow**: Supports flight search (`searchFlights`), flight status (`displayFlightStatus`), interactive seat selection (`selectSeats`), reservation creation (`createReservation`), payment authorization/verification (`authorizePayment`, `verifyPayment`), and boarding pass rendering (`displayBoardingPass`).
- **Authentication & Chat History**: Email/password registration and login (`next-auth` + `bcrypt-ts`), with persistent per-user chats and reservations stored in PostgreSQL and accessible from a slide-out history sidebar.

---

## Features & Tech Stack

- **Framework**: Next.js 15 (`next dev --turbo`), React 19, TypeScript
- **AI & Streaming**: Vercel AI SDK (`ai@3.4.9`), `@ai-sdk/google`, `streamdown`
  - Uses `gemini-3.1-flash-lite` by default with automatic failover across `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite-preview`, and `gemini-flash-lite-latest` on `429`/`5xx` responses or stalled headers, plus `thoughtSignature` compatibility for multi-step tool calls.
- **Database**: PostgreSQL with Drizzle ORM (`User`, `Chat`, and `Reservation` tables)
- **Authentication**: NextAuth v5 beta (Credentials provider with `bcrypt-ts`)
- **UI**: Tailwind CSS, Radix UI / shadcn/ui, Framer Motion, Sonner toasts

---

## Requirements

- **Node.js** `20+` and **pnpm**
- **Google Gemini API Key** (`GOOGLE_GENERATIVE_AI_API_KEY`)
- **PostgreSQL Database URL** (`POSTGRES_URL`) — e.g., Neon or Vercel Postgres (note: `db/queries.ts` connects with `?sslmode=require`)
- **Auth Secret** (`AUTH_SECRET`) — random 32-byte base64 string for NextAuth
- **Optional — Vercel Blob Token** (`BLOB_READ_WRITE_TOKEN`) — only needed if you want uploaded files stored in Vercel Blob instead of the built-in local base64 `data:` URL fallback

---

## How to Run Locally

### 1. Install dependencies
```bash
pnpm install
```

### 2. Configure environment variables
Create a `.env.local` file in the project root (used by Next.js, `db/migrate.ts`, and `drizzle.config.ts`; `.env.example` can be used as a reference):

```env
GOOGLE_GENERATIVE_AI_API_KEY=your_gemini_api_key
AUTH_SECRET=your_random_base64_secret
POSTGRES_URL=postgresql://user:password@host/dbname?sslmode=require

# Optional: omit to use the built-in local base64 fallback for uploads
# BLOB_READ_WRITE_TOKEN=your_vercel_blob_token
```

You can generate `AUTH_SECRET` with:
```bash
openssl rand -base64 32
```

### 3. Run database migrations
```bash
pnpm exec tsx db/migrate
```

### 4. Start the development server
```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser, register an account, and start chatting.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the Next.js development server with Turbopack |
| `pnpm build` | Run Drizzle migrations (`tsx db/migrate`) and build for production |
| `pnpm start` | Start the production server |
| `pnpm lint` | Run ESLint via `next lint` |
