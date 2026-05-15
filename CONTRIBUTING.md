# Contributing to MarketTrust Escrow Core

Thank you for your interest in contributing! This document covers everything you need to go from zero to a merged pull request.

---

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [Development Workflow](#development-workflow)
- [Branch Naming](#branch-naming)
- [Commit Conventions](#commit-conventions)
- [Pull Request Guidelines](#pull-request-guidelines)
- [Reporting Bugs](#reporting-bugs)
- [Suggesting Features](#suggesting-features)

---

## Code of Conduct

This project follows the [Contributor Covenant](https://www.contributor-covenant.org/version/2/1/code_of_conduct/). By participating, you agree to uphold a respectful and inclusive environment.

---

## Getting Started

### 1. Fork and clone

```bash
git clone https://github.com/your-org/markettrust-backend.git
cd markettrust-backend
```

### 2. Install dependencies

```bash
npm install
```

### 3. Set up environment

```bash
cp .env.example .env
# Fill in your local PostgreSQL credentials and Stellar testnet config
```

You can use the public Stellar testnet RPC:
```
STELLAR_RPC_URL=https://soroban-testnet.stellar.org
STELLAR_NETWORK_PASSPHRASE=Test SDF Network ; September 2015
```

### 4. Start the dev server

```bash
npm run start:dev
```

The API will be available at `http://localhost:3000/api/v1`.

---

## Project Structure

```
src/
├── main.ts                          # App bootstrap
├── app.module.ts                    # Root module — wires everything together
├── escrow/                          # Core escrow domain
│   ├── escrow.controller.ts         # HTTP route handlers
│   ├── escrow.service.ts            # Business logic
│   ├── escrow.entity.ts             # TypeORM database entity
│   ├── escrow.dto.ts                # Input validation schemas
│   └── escrow.module.ts
├── stellar/                         # Blockchain interaction layer
│   ├── stellar.service.ts           # XDR submission + event fetching
│   └── stellar.module.ts
├── event-listener/                  # Background sync service
│   ├── event-listener.service.ts    # Polls Soroban events every 10s
│   └── event-listener.module.ts
└── common/
    └── filters/
        └── all-exceptions.filter.ts # Global HTTP error handler
```

For a deeper explanation of how these pieces interact, see [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

---

## Development Workflow

1. **Check existing issues** before starting work — someone may already be on it
2. **Open an issue** if one doesn't exist, describe what you're building and why
3. **Create a branch** from `main` (see naming below)
4. **Write your code** — keep changes focused and minimal
5. **Test your changes** — run `npm test` and verify the dev server starts cleanly
6. **Open a PR** against `main` with a clear description

---

## Branch Naming

```
feat/<short-description>      # New feature
fix/<short-description>       # Bug fix
docs/<short-description>      # Documentation only
refactor/<short-description>  # Code change with no behavior change
chore/<short-description>     # Tooling, deps, config
```

Examples:
```
feat/add-escrow-expiry
fix/event-listener-ledger-drift
docs/improve-api-reference
```

---

## Commit Conventions

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <short summary>
```

| Type | When to use |
|---|---|
| `feat` | A new feature |
| `fix` | A bug fix |
| `docs` | Documentation changes |
| `refactor` | Code restructuring, no behavior change |
| `test` | Adding or updating tests |
| `chore` | Dependency updates, config, tooling |

Examples:
```
feat(escrow): add expiry timestamp to escrow entity
fix(stellar): handle timeout on transaction polling
docs(api): add dispute endpoint response schema
```

---

## Pull Request Guidelines

- **One concern per PR** — don't bundle unrelated changes
- **Fill out the PR template** — describe what changed and why
- **Link the related issue** — use `Closes #<issue-number>` in the description
- **Keep diffs small** — large PRs are hard to review and slow to merge
- **Don't commit `.env`** — it's gitignored for a reason

### PR Checklist

Before opening a PR, confirm:

- [ ] `npm run start:dev` starts without errors
- [ ] `npm test` passes
- [ ] New endpoints have corresponding DTOs with validation
- [ ] No private keys, secrets, or credentials in the diff
- [ ] Relevant documentation updated (README, API.md, ARCHITECTURE.md)

---

## Reporting Bugs

Open a GitHub issue with:

1. **What you expected** to happen
2. **What actually happened** (include error messages and logs)
3. **Steps to reproduce**
4. **Environment** — Node version, OS, Stellar network (testnet/mainnet)

---

## Suggesting Features

Open a GitHub issue tagged `enhancement`. Describe:

1. The problem you're trying to solve
2. Your proposed solution
3. Any alternatives you considered

We'll discuss it before any implementation work begins.

---

Questions? Open a discussion or reach out via the project's GitHub Discussions tab.
