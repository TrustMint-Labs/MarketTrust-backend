# Architecture

This document describes the system design of MarketTrust Escrow Core — how the modules are structured, how data flows through the system, and the reasoning behind key decisions.

---

## Table of Contents

- [Overview](#overview)
- [Module Breakdown](#module-breakdown)
- [Data Flow](#data-flow)
- [Database Schema](#database-schema)
- [Stellar Integration](#stellar-integration)
- [Event Listener](#event-listener)
- [Security Design](#security-design)
- [Key Design Decisions](#key-design-decisions)

---

## Overview

MarketTrust is a **coordination layer**, not a custodian. It sits between a client application and the Stellar blockchain:

```
┌─────────────────────────────────────────────────────────────┐
│                        Client App                           │
│  (signs transactions locally — private key never leaves)    │
└────────────────────────┬────────────────────────────────────┘
                         │  signed XDR + metadata
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                  MarketTrust API (NestJS)                    │
│                                                             │
│   EscrowController → EscrowService → StellarService         │
│                              ↓                              │
│                       PostgreSQL DB                         │
│                              ↑                              │
│                   EventListenerService                      │
│               (polls Soroban RPC every 10s)                 │
└────────────────────────┬────────────────────────────────────┘
                         │  submits XDR / reads events
                         ▼
┌─────────────────────────────────────────────────────────────┐
│              Stellar Network (Soroban RPC)                  │
│                  Escrow Smart Contract                      │
└─────────────────────────────────────────────────────────────┘
```

---

## Module Breakdown

### `EscrowModule`

The core domain module. Owns the escrow lifecycle.

| File | Responsibility |
|---|---|
| `escrow.controller.ts` | Exposes REST endpoints, delegates to service |
| `escrow.service.ts` | Validates state transitions, calls StellarService, persists results |
| `escrow.entity.ts` | TypeORM entity — maps to the `escrows` PostgreSQL table |
| `escrow.dto.ts` | Input validation via `class-validator` — unknown fields are stripped |

### `StellarModule`

Encapsulates all blockchain interaction. Nothing outside this module talks to the Stellar SDK directly.

| File | Responsibility |
|---|---|
| `stellar.service.ts` | Deserializes XDR, submits transactions, polls for confirmation, fetches contract events |

### `EventListenerModule`

Background sync service. Keeps the database consistent with on-chain state.

| File | Responsibility |
|---|---|
| `event-listener.service.ts` | Runs on a 10-second cron, fetches Soroban events, maps them to status updates |

### `common/filters`

| File | Responsibility |
|---|---|
| `all-exceptions.filter.ts` | Catches all unhandled exceptions, returns a clean JSON error — no stack traces exposed |

---

## Data Flow

### Creating an Escrow

```
Client
  │
  │  POST /api/v1/escrow/create
  │  { buyer, seller, amount, asset, signedXdr }
  │
  ▼
EscrowController.create()
  │
  ▼
EscrowService.create()
  │  validates DTO (whitelist, transform)
  │
  ▼
StellarService.submitCreateEscrow(signedXdr)
  │  deserializes XDR → Transaction
  │  calls rpc.sendTransaction()
  │  polls rpc.getTransaction() until SUCCESS or timeout
  │  extracts contractEscrowId from return value
  │
  ▼
EscrowService (continued)
  │  saves Escrow record to PostgreSQL with status = FUNDED
  │
  ▼
HTTP 201 { id, contractEscrowId, buyer, seller, amount, status, txHash, ... }
```

### Releasing / Refunding / Disputing

Same flow as above — `EscrowService` first checks the current status is `FUNDED` before submitting the XDR. This prevents double-spends and invalid state transitions at the application layer (the contract enforces them on-chain too).

### Event Listener Sync

```
EventListenerService (every 10s)
  │
  ▼
StellarService.getContractEvents(lastProcessedLedger)
  │
  ▼
For each event:
  │  map topic symbol → EscrowStatus
  │  extract contractEscrowId from event value
  │
  ▼
EscrowService.updateFromEvent(contractEscrowId, status, txHash)
  │  UPDATE escrows SET status = ? WHERE contractEscrowId = ?
  │
  ▼
lastProcessedLedger = latest event ledger
```

This means even if the API server was down when a transaction confirmed, the next poll cycle will reconcile the database.

---

## Database Schema

### `escrows` table

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | Primary key, generated |
| `contractEscrowId` | `varchar` | Unique ID returned by the Soroban contract |
| `buyer` | `varchar` | Stellar public key (G...) |
| `seller` | `varchar` | Stellar public key (G...) |
| `amount` | `decimal(20,7)` | Matches Stellar's 7 decimal precision |
| `asset` | `varchar` | Default `XLM` |
| `status` | `enum` | `pending` `funded` `released` `refunded` `disputed` |
| `txHash` | `varchar` | Last relevant transaction hash |
| `disputeReason` | `varchar` | Populated on dispute |
| `createdAt` | `timestamp` | Auto-managed |
| `updatedAt` | `timestamp` | Auto-managed |

`synchronize: true` is only enabled in non-production environments. For production, use TypeORM migrations.

---

## Stellar Integration

### Non-custodial design

The server **never generates, stores, or receives private keys**. The client:

1. Builds the Soroban contract invocation transaction
2. Signs it locally with their wallet
3. Encodes it as base64 XDR
4. Sends the XDR to the API

`StellarService` deserializes the XDR using `TransactionBuilder.fromXDR()`, validates it can be parsed, then submits it via `rpc.sendTransaction()`.

### Transaction confirmation

Soroban transactions are asynchronous. After submission, `StellarService` polls `rpc.getTransaction()` every 1.5 seconds for up to 30 seconds. If the transaction doesn't confirm in time, a 500 error is returned and the escrow record is not written.

### Contract events

Events are fetched using `rpc.getEvents()` filtered by `contractId`. The event topic symbol maps to an escrow status:

| Event topic | Status |
|---|---|
| `escrow_created` | `funded` |
| `escrow_released` | `released` |
| `escrow_refunded` | `refunded` |
| `escrow_disputed` | `disputed` |

---

## Event Listener

`EventListenerService` implements `OnModuleInit` to capture the latest ledger on startup, then uses `@Cron(EVERY_10_SECONDS)` to poll forward from that point.

The `lastProcessedLedger` cursor is held in memory. On restart, it resets to the current ledger minus one — meaning it will re-process the most recent ledger but won't replay the entire chain. For production use, consider persisting this cursor to the database.

---

## Security Design

| Concern | Mitigation |
|---|---|
| Private key exposure | Server never receives or stores keys — XDR-only model |
| Invalid input | `ValidationPipe` with `whitelist: true` strips unknown fields |
| Abuse / DoS | `ThrottlerGuard` on all escrow routes, configurable via env |
| Error leakage | `AllExceptionsFilter` returns sanitized errors, logs full detail server-side |
| Auto-migration in prod | `synchronize` gated on `NODE_ENV !== 'production'` |

---

## Key Design Decisions

**Why accept signed XDR instead of building transactions server-side?**  
Building transactions server-side would require the server to hold or receive private keys. Accepting pre-signed XDR keeps the server stateless with respect to key material and shifts signing responsibility entirely to the client.

**Why PostgreSQL over MongoDB?**  
Escrow records have a well-defined, relational schema with strict status transitions. A relational database with enum constraints and TypeORM's type safety is a better fit than a document store here.

**Why poll events instead of using a webhook/stream?**  
Soroban RPC's `getEvents` is the standard mechanism for indexing contract events. A 10-second poll interval is a reasonable tradeoff between latency and RPC load for a v1. A streaming approach can be layered on later.

**Why not use a job queue for transaction submission?**  
For v1, synchronous submission with polling keeps the architecture simple and the API response immediate. A queue (e.g., BullMQ) would be the right next step for handling high throughput or retry logic.
