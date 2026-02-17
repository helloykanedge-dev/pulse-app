# Pulse — Setup Guide

## Prerequisites
- Node.js 18+
- Bun (package manager)
- Convex account (https://convex.dev)
- Mux account (for live streaming)

## Quick Start

### 1. Clone & Install
```bash
git clone <repo-url>
cd pulse-app
bun install
```

### 2. Convex Backend
```bash
# Login to Convex
npx convex login

# Deploy backend (dev)
npx convex dev --once

# Deploy backend (production)
npx convex deploy
```

### 3. Environment Variables
See `docs/ENV.md` for all required environment variables.

### 4. Run Mobile App
```bash
cd apps/default
bun start
```

### 5. Run Tests
In the Convex Dashboard → Functions tab:
- Run `backendTests:runAllTests` to validate all server-side rules.

## Project Structure
```
/
├── apps/default/          # Expo mobile app
│   ├── app/               # Expo Router pages
│   ├── components/        # React Native components
│   └── lib/               # Frontend utilities
├── packages/backend/
│   └── convex/            # Convex backend functions
│       ├── schema.ts      # Database schema
│       ├── planConfig.ts  # Plan pricing & limits (source of truth)
│       ├── offers.ts      # Offer CRUD with quota enforcement
│       ├── adminConsole.ts # Admin queries & mutations with audit
│       ├── backendTests.ts # Server-side rule tests
│       ├── auth.ts        # Better Auth configuration
│       ├── functions.ts   # Protected function wrappers
│       └── ...            # Feature-specific modules
├── assets/                # Shared images & icons
└── docs/                  # Documentation
    ├── SETUP.md           # This file
    ├── ENV.md             # Environment variables
    └── BACKEND_RULES.md   # Server-side enforcement rules
```

## Key Conventions
- **Convex** is the only backend — no other API servers.
- **Better Auth** handles authentication (email/password, OAuth, anonymous).
- **planConfig.ts** is the single source of truth for pricing/limits.
- All admin mutations write to `adminAudit` table.
- Schema validation is relaxed (`schemaValidation: false`) during development.
