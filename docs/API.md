# API Reference

Base URL: `http://localhost:3000/api/v1`

All requests and responses use `application/json`. Unknown request fields are silently stripped.

---

## Table of Contents

- [Create Escrow](#post-escrowcreate)
- [Release Escrow](#post-escrowrelease)
- [Refund Escrow](#post-escrowrefund)
- [Dispute Escrow](#post-escrowdispute)
- [Get Escrow](#get-escrowid)
- [Error Responses](#error-responses)
- [Escrow Status Reference](#escrow-status-reference)

---

## POST `/escrow/create`

Create and fund a new escrow. The client must build and sign the Soroban contract invocation transaction locally, then submit the signed XDR here.

### Request body

```json
{
  "buyer":     "GABC...XYZ",
  "seller":    "GXYZ...ABC",
  "amount":    "100.0000000",
  "asset":     "XLM",
  "signedXdr": "<base64-encoded signed XDR>"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `buyer` | string | ✅ | Buyer's Stellar public key |
| `seller` | string | ✅ | Seller's Stellar public key |
| `amount` | string (numeric) | ✅ | Amount in stroops-compatible decimal (7 places) |
| `asset` | string | ❌ | Asset code — defaults to `XLM` |
| `signedXdr` | string | ✅ | Base64-encoded signed transaction XDR |

### Response `201 Created`

```json
{
  "id": "3f2a1b4c-...",
  "contractEscrowId": "abc123",
  "buyer": "GABC...XYZ",
  "seller": "GXYZ...ABC",
  "amount": "100.0000000",
  "asset": "XLM",
  "status": "funded",
  "txHash": "a1b2c3...",
  "disputeReason": null,
  "createdAt": "2026-05-15T14:00:00.000Z",
  "updatedAt": "2026-05-15T14:00:00.000Z"
}
```

---

## POST `/escrow/release`

Buyer releases funds to the seller. The buyer must sign the release transaction locally.

### Request body

```json
{
  "escrowId":  "3f2a1b4c-...",
  "signedXdr": "<base64-encoded signed XDR>"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `escrowId` | string (UUID) | ✅ | MarketTrust escrow UUID |
| `signedXdr` | string | ✅ | Buyer-signed release transaction XDR |

### Response `200 OK`

```json
{
  "id": "3f2a1b4c-...",
  "status": "released",
  "txHash": "d4e5f6...",
  ...
}
```

---

## POST `/escrow/refund`

Seller refunds the buyer. The seller must sign the refund transaction locally.

### Request body

```json
{
  "escrowId":  "3f2a1b4c-...",
  "signedXdr": "<base64-encoded signed XDR>"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `escrowId` | string (UUID) | ✅ | MarketTrust escrow UUID |
| `signedXdr` | string | ✅ | Seller-signed refund transaction XDR |

### Response `200 OK`

```json
{
  "id": "3f2a1b4c-...",
  "status": "refunded",
  "txHash": "g7h8i9...",
  ...
}
```

---

## POST `/escrow/dispute`

Either party raises a dispute. The disputing party must sign the dispute transaction locally.

### Request body

```json
{
  "escrowId":  "3f2a1b4c-...",
  "reason":    "Item was not delivered after 14 days.",
  "signedXdr": "<base64-encoded signed XDR>"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `escrowId` | string (UUID) | ✅ | MarketTrust escrow UUID |
| `reason` | string (min 10 chars) | ✅ | Human-readable dispute reason |
| `signedXdr` | string | ✅ | Signed dispute transaction XDR |

### Response `200 OK`

```json
{
  "id": "3f2a1b4c-...",
  "status": "disputed",
  "disputeReason": "Item was not delivered after 14 days.",
  "txHash": "j1k2l3...",
  ...
}
```

---

## GET `/escrow/:id`

Fetch escrow metadata by its UUID.

### Path parameter

| Parameter | Description |
|---|---|
| `id` | MarketTrust escrow UUID |

### Response `200 OK`

```json
{
  "id": "3f2a1b4c-...",
  "contractEscrowId": "abc123",
  "buyer": "GABC...XYZ",
  "seller": "GXYZ...ABC",
  "amount": "100.0000000",
  "asset": "XLM",
  "status": "funded",
  "txHash": "a1b2c3...",
  "disputeReason": null,
  "createdAt": "2026-05-15T14:00:00.000Z",
  "updatedAt": "2026-05-15T14:00:00.000Z"
}
```

---

## Error Responses

All errors follow a consistent shape:

```json
{
  "statusCode": 400,
  "message": "Escrow is not in funded status",
  "timestamp": "2026-05-15T14:05:00.000Z",
  "path": "/api/v1/escrow/release"
}
```

| Status | Meaning |
|---|---|
| `400 Bad Request` | Validation failure or invalid state transition |
| `404 Not Found` | Escrow UUID does not exist |
| `429 Too Many Requests` | Rate limit exceeded |
| `500 Internal Server Error` | Transaction submission failed or RPC error |

Stack traces are never included in error responses.

---

## Escrow Status Reference

| Status | Description | Terminal? |
|---|---|---|
| `pending` | Record created, on-chain confirmation pending | No |
| `funded` | Funds locked in the Soroban contract | No |
| `released` | Funds transferred to seller | ✅ Yes |
| `refunded` | Funds returned to buyer | ✅ Yes |
| `disputed` | Under dispute resolution | No |

Only escrows in `funded` status can be released, refunded, or disputed.
