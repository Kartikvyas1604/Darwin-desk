# Security Policy

## Reporting a vulnerability

Do not open a public issue for anything exploitable. Use GitHub's
**Security Advisories → Report a vulnerability** flow on this repository, or reach the
maintainers directly through the repository owner's listed contact. Reports receive a
response within 72 hours and fixes are prioritized by exploitability.

## Scope

- `app/` and `lib/` — the Next.js backend (fleet engine, route handlers, admin gate) and UI.
- `Contracts/contracts/contracts/AgentGuardHook.sol` — the Uniswap v4 hook and its scripts.
- Deployment configuration — anything in `.env.example` that maps to real credentials.

## Security model, in brief

- The engine computes money exclusively in integer micro-USDC; canonical snapshots hash to
  a sha256 state digest so any tampering with event order or values changes the hash.
- Evolution epochs are operator-gated (`X-ADMIN-KEY` → `ADMIN_API_KEY`); the endpoint
  refuses to run when the key is not configured.
- x402 quotes return HTTP 402 with payment requirements and never fabricate a settled
  receipt; settlement is delegated to the configured facilitator.
- Onchain guardrail status is read from the deployed `AgentGuardHook` v2 via public RPC —
  the chain is the source of truth for authorization and policy.
- The event feed sources exclusively from the Hedera Mirror Node; the store never injects
  synthetic activity.

## Known posture

- Epoch state persists in the server process; durable submission of verdicts to HCS is the
  documented adapter path. Deploy as a long-running service or front the store with the
  mirror topic.
- The hook contract follows the checks in its test suite; treat it as pre-audit code when
  handling real funds and act accordingly.
