# Document Chat App

TypeScript monorepo for a document-chat application.

## Folder Layout

```text
.
├── api/            # Express + TypeScript backend
│   ├── src/
│   │   └── index.ts
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── web/            # Next.js App Router + TypeScript + Tailwind frontend
├── .gitignore
├── AGENTS.md
├── AI-NOTES.md
└── README.md
```

## Running Both Apps

### 1. API (`api/`)

```bash
cd api
cp .env.example .env
npm install
npm run dev
```

The API server listens on `http://localhost:4000` (or `PORT` from `api/.env`) and exposes `GET /health` returning `{ ok: true }`.

### 2. Web (`web/`)

```bash
cd web
npm install
npm run dev
```

The Next.js app runs on `http://localhost:3000`.
