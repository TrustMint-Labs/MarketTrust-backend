<div align="center">

# 🔐 MarketTrust Escrow Core

**Trustless, non-custodial escrow on the Stellar blockchain.**  
Secure buyer–seller transactions with on-chain dispute resolution — powered by Soroban smart contracts.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-green.svg)](https://nodejs.org)
[![NestJS](https://img.shields.io/badge/NestJS-10-red.svg)](https://nestjs.com)
[![Stellar](https://img.shields.io/badge/Stellar-Soroban-blueviolet.svg)](https://stellar.org)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)

</div>

---

## What is MarketTrust?

MarketTrust is an open-source backend service that enables **trustless peer-to-peer commerce** on the Stellar network. It acts as the off-chain coordination layer for a Soroban escrow smart contract — handling transaction submission, state indexing, and event-driven status updates — without ever touching a user's private key.

**The core guarantee:** funds are locked on-chain and can only move when both parties agree, or when a dispute is resolved. The server is a coordinator, not a custodian.

---

## ✨ Features

- **Non-custodial** — private keys never leave the client; the API only accepts pre-signed XDR envelopes
- **On-chain escrow** — funds locked in a Soroban smart contract, not a database
- **Dispute resolution** — either party can raise a dispute, triggering on-chain arbitration
- **Real-time indexing** — event listener polls Soroban RPC every 10 seconds and syncs state to PostgreSQL
- **Production-ready structure** — rate limiting, structured logging, global error handling, input validation
- **Developer-friendly** — clean REST API, typed DTOs, full environment configuration

---

## 📚 Documentation

| Document | Description |
|---|---|
| **[Architecture](./docs/ARCHITECTURE.md)** | System design, module breakdown, data flow diagrams |
| **[API Reference](./docs/API.md)** | All endpoints, request/response schemas, error codes |
| **[Contributing](./CONTRIBUTING.md)** | How to set up locally, branch strategy, PR guidelines |
| **[License](./LICENSE)** | MIT — TrustMint Labs |

---

## 🏗️ Tech Stack

| Layer | Technology |
|---|---|
| Framework | NestJS 10 |
| Blockchain | Stellar SDK 12 + Soroban RPC |
| Database | PostgreSQL 15 + TypeORM |
| Validation | class-validator + class-transformer |
| Logging | Winston + nest-winston |
| Rate Limiting | @nestjs/throttler |
| Scheduling | @nestjs/schedule |

---

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- PostgreSQL 15+
- A deployed Soroban escrow contract

### 1. Clone & install

```bash
git clone https://github.com/your-org/markettrust-backend.git
cd markettrust-backend
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

| Variable | Description | Example |
|---|---|---|
| `PORT` | HTTP server port | `3000` |
| `NODE_ENV` | Environment | `development` |
| `DB_HOST` | PostgreSQL host | `localhost` |
| `DB_PORT` | PostgreSQL port | `5432` |
| `DB_USER` | Database user | `postgres` |
| `DB_PASS` | Database password | `postgres` |
| `DB_NAME` | Database name | `markettrust` |
| `STELLAR_RPC_URL` | Soroban RPC endpoint | `https://soroban-testnet.stellar.org` |
| `STELLAR_NETWORK_PASSPHRASE` | Network passphrase | `Test SDF Network ; September 2015` |
| `SOROBAN_CONTRACT_ID` | Deployed contract address | `CXXX...` |
| `THROTTLE_TTL` | Rate limit window (seconds) | `60` |
| `THROTTLE_LIMIT` | Max requests per window | `30` |

### 3. Run

```bash
# Development (hot reload)
npm run start:dev

# Production
npm run build && npm start
```

API is live at **`http://localhost:3000/api/v1`**

---

## 🔌 API Overview

> Full request/response schemas and error codes → **[docs/API.md](./docs/API.md)**

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/escrow/create` | Create and fund a new escrow |
| `POST` | `/api/v1/escrow/release` | Buyer releases funds to seller |
| `POST` | `/api/v1/escrow/refund` | Seller refunds buyer |
| `POST` | `/api/v1/escrow/dispute` | Either party raises a dispute |
| `GET` | `/api/v1/escrow/:id` | Fetch escrow metadata by UUID |

### Example — Create Escrow

```bash
curl -X POST http://localhost:3000/api/v1/escrow/create \
  -H "Content-Type: application/json" \
  -d '{
    "buyer": "GABC...",
    "seller": "GXYZ...",
    "amount": "100.0000000",
    "asset": "XLM",
    "signedXdr": "<base64-encoded signed XDR>"
  }'
```

---

## 🔄 Escrow Lifecycle

```
  [Client signs XDR]
         │
         ▼
   POST /escrow/create
         │
         ▼
  ┌─────────────┐
  │   FUNDED    │  ← funds locked on-chain
  └──────┬──────┘
         │
    ┌────┴────┐
    │         │
    ▼         ▼
RELEASED   REFUNDED    ← terminal states
         │
         ▼
      DISPUTED         ← awaiting arbitration
```

| Status | Description |
|---|---|
| `pending` | Record created, not yet confirmed on-chain |
| `funded` | Funds locked in the Soroban contract |
| `released` | Funds transferred to seller |
| `refunded` | Funds returned to buyer |
| `disputed` | Under dispute resolution |

---

## 🛡️ Security Model

**No private keys are stored or transmitted to this server.** All transaction signing happens client-side. The API receives only the final signed XDR envelope and submits it to the Soroban RPC.

- Input validation on every endpoint via `class-validator` — unknown fields are stripped
- Rate limiting configurable per environment via `THROTTLE_TTL` / `THROTTLE_LIMIT`
- Global exception filter ensures no stack traces or internal details leak to API consumers
- `synchronize: true` (auto-migration) is disabled in production

---

## 🤝 Contributing

We welcome contributions of all kinds — bug fixes, features, documentation, and tests.

See **[CONTRIBUTING.md](./CONTRIBUTING.md)** for the full guide including local setup, branch naming, commit conventions, and PR checklist.

---

## 📄 License

[MIT](./LICENSE) © 2026 TrustMint Labs
