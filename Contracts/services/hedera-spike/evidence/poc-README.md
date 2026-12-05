# x402 Inference Pay Per Request PoC

A proof-of-concept that wires together **Hedera Agent Kit**, the **x402 payment protocol**, and a **local LLM** so that every inference request is automatically paid for on-chain before the model sees the prompt.

The browser UI lets you toggle between **Hedera Testnet and Mainnet** and between **USDC and HBAR** payment — each chat message triggers a real on-chain micropayment of **$0.001** before the model responds. Payment status streams live to the browser as each stage completes.

---

## What this demonstrates

- **x402 on Hedera** — the `exact` payment scheme using USDC or native HBAR on `hedera:testnet` / `hedera:mainnet`, settled via public facilitators.
- **Runtime network + asset switching** — toggle between testnet/mainnet and USDC/HBAR directly in the chat UI without restarting servers.
- **Hedera Agent Kit** — `HederaAIToolkit` + `wrapLanguageModel` from `@hashgraph/hedera-agent-kit-ai-sdk` wraps the local model with Hedera middleware.
- **OpenAI-compatible local inference** — LM Studio serves any GGUF model over an OpenAI-compatible API; the proxy adds the payment gate in front of it.
- **Live payment status** — the browser receives a Server-Sent Events stream as the payment moves through `connecting → payment required → signing → submitted → model running → settled`.

---

## Architecture

```
Browser (Chat UI)
    │  POST /api/chat  { messages, network, asset }  (SSE stream)
    ▼
Agent Server  :3001                    packages/agent
    │  Dual x402 clients (testnet + mainnet signers)
    │  HederaAIToolkit middleware (per network)
    │  Routes to /v1/{network}/{asset}/chat/completions
    ▼
Inference Service  :4021               packages/service
    │  4 payment-gated routes (testnet+mainnet × USDC+HBAR)
    │  Testnet routes → x402.org/facilitator
    │  Mainnet routes → api.blocky402.com
    │  → proxies to LM Studio on verify
    ▼
LM Studio  :1234                       local desktop app
    │  OpenAI-compatible /v1/chat/completions
    ▼
 Response travels back up the chain
 Facilitator settles tx on Hedera (async)
```

### Service routes

| Route | Network | Asset | Facilitator |
|---|---|---|---|
| `POST /v1/testnet/usdc/chat/completions` | hedera:testnet | USDC `0.0.429274` | x402.org |
| `POST /v1/testnet/hbar/chat/completions` | hedera:testnet | HBAR `0.0.0` | x402.org |
| `POST /v1/mainnet/usdc/chat/completions` | hedera:mainnet | USDC `0.0.456858` | api.blocky402.com |
| `POST /v1/mainnet/hbar/chat/completions` | hedera:mainnet | HBAR `0.0.0` | api.blocky402.com |

### Payment flow (per request)

1. Browser sends `{ messages, network, asset }` to `/api/chat`.
2. Agent server calls the corresponding inference service route — gets **HTTP 402**.
3. x402 client selects the registered signer matching the network in the 402 response.
4. Client builds a Hedera `TransferTransaction`, signs with the agent's ECDSA key.
5. Retries the request with the base64-encoded transaction in the `PAYMENT-SIGNATURE` header.
6. Inference service calls the appropriate facilitator `/verify` → on success, proxies to LM Studio.
7. LM Studio generates the response; inference service returns it to the agent.
8. Facilitator co-signs and submits the transfer to Hedera (async settlement).

---

## Prerequisites

| Requirement | Notes |
|---|---|
| Node.js ≥ 20 | `node -v` to check |
| LM Studio | [lmstudio.ai](https://lmstudio.ai) — desktop app |
| 2 × Hedera Testnet ECDSA accounts | Agent (payer) + service (receiver) |
| 2 × Hedera Mainnet ECDSA accounts | Required only if using Mainnet in the UI |
| Testnet HBAR | For transaction fees on testnet accounts |
| Testnet USDC | Agent account only — from [faucet.circle.com](https://faucet.circle.com) (Hedera Testnet) |
| Mainnet HBAR | For fees on mainnet accounts (if using Mainnet) |
| Mainnet USDC | Agent mainnet account only — from [faucet.circle.com](https://faucet.circle.com) (Hedera Mainnet) |

---

## Quick Start

### 1. Clone and install

```bash
git clone https://github.com/narbs91/x402-inference-agent-kit-poc.git
cd x402-inference-agent-kit-poc
npm install
```

### 2. Create Hedera accounts

Go to [portal.hedera.com](https://portal.hedera.com) and create **two ECDSA accounts** for testnet — one for the agent (payer) and one for the inference service (receiver). Save the Account IDs and private keys.

Fund both accounts with testnet HBAR via the [Hedera Faucet](https://faucet.hedera.com).

For **Mainnet** support, repeat with two mainnet ECDSA accounts.

### 3. Associate USDC (testnet)

The x402 facilitator requires both testnet accounts to hold a USDC token association before USDC payments can flow. HBAR is native and requires no association.

```bash
# Associate agent wallet
HEDERA_ACCOUNT_ID=0.0.XXXXX HEDERA_PRIVATE_KEY=0x... npm run associate -w scripts

# Associate service wallet
HEDERA_ACCOUNT_ID=0.0.YYYYY HEDERA_PRIVATE_KEY=0x... npm run associate -w scripts
```

For **mainnet USDC**, run the same script with `HEDERA_NETWORK=mainnet`:

```bash
HEDERA_ACCOUNT_ID=0.0.AAAAA HEDERA_PRIVATE_KEY=0x... HEDERA_NETWORK=mainnet npm run associate -w scripts
HEDERA_ACCOUNT_ID=0.0.BBBBB HEDERA_PRIVATE_KEY=0x... HEDERA_NETWORK=mainnet npm run associate -w scripts
```

### 4. Fund wallets with USDC

Go to [faucet.circle.com](https://faucet.circle.com) and fund the **agent** accounts (not service) with USDC on the relevant networks. The service account only receives, so it needs no USDC balance to start.

### 5. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your credentials. At minimum, testnet credentials are required. Mainnet credentials are only needed if you want to use the Mainnet toggle in the UI.

### 6. Start LM Studio

Download a chat-tuned model (e.g. Qwen 2.5 7B Instruct, Llama 3.1 8B) and start the local server:

- **GUI**: Developer tab → Start Server (port 1234)
- **CLI**: `lms server start`

Note the model name exactly — paste it into `LM_STUDIO_MODEL` in your `.env`.

### 7. Run

```bash
npm run dev
```

This starts both servers concurrently:

- **Inference service** on `http://localhost:4021`
- **Agent UI** on `http://localhost:3001`

Open **http://localhost:3001** in your browser.

---

## Project Structure

```
├── packages/
│   ├── service/                 Inference proxy
│   │   └── src/
│   │       ├── server.ts        4 payment-gated routes (testnet+mainnet × USDC+HBAR)
│   │       └── x402.ts          Resource server factory — one per facilitator
│   │
│   └── agent/                   Agent + chat UI
│       ├── public/
│       │   └── index.html       Chat UI — network/asset toggles, SSE, Hedera branding
│       └── src/
│           ├── server.ts        Express API — /api/chat accepts { network, asset }
│           ├── x402-client.ts   Dual signers (testnet + mainnet) registered at startup
│           └── model.ts         Per-network HederaAIToolkit; routes to correct service URL
│
├── scripts/
│   └── associate-token.ts       USDC token association — supports testnet + mainnet
│
├── .env.example                 Environment variable template
├── SETUP.md                     Detailed wallet setup guide
└── tsconfig.base.json           Shared TypeScript config
```

---

## Tech Stack

| Layer | Package | Version |
|---|---|---|
| AI SDK | `ai` | ^6.0.86 |
| OpenAI provider | `@ai-sdk/openai` | ^3.0.84 |
| Hedera Agent Kit | `@hashgraph/hedera-agent-kit` | ^4.0.0 |
| Hedera Agent Kit AI | `@hashgraph/hedera-agent-kit-ai-sdk` | ^1.0.0 |
| Hedera SDK | `@hiero-ledger/sdk` | ^2.85.0 |
| x402 client | `@x402/fetch`, `@x402/hedera`, `@x402/core` | ^2.18.0 |
| x402 server | `@x402/express`, `@x402/hedera`, `@x402/core` | ^2.18.0 |
| HTTP framework | `express` | ^4.21.2 |
| Local LLM | LM Studio | — |
| Testnet facilitator | `https://x402.org/facilitator` | — |
| Mainnet facilitator | `https://api.blocky402.com` | — |

---

## Live Payment Status UI

The chat interface streams Server-Sent Events while a request is in flight. Each bubble shows a live step tracker:

```
🔌 Connect         ✓ done
💳 Sign tx         ✓ done
📤 Submit to x402  ◉ active  ← spinner while facilitator verifies
🧠 Model running   ○ pending
✓  Settled         ○ pending

↳ Submitting payment to x402 facilitator…
```

Once the response arrives the tracker is replaced with the assistant bubble, which:
- Renders the full reply as **Markdown** (code blocks, tables, lists, etc.)
- Shows a `✓ x402 paid · 0.001 USDC` (or `0.001 HBAR`) badge
- Includes a **HashScan ↗** link to the service account on [hashscan.io](https://hashscan.io) pointing to the correct network (testnet or mainnet)

### Network and asset toggles

The header contains two pill-style toggle groups:

- **Net**: `Testnet` | `Mainnet` — switches which Hedera network payments are routed to and which facilitator verifies them
- **Asset**: `USDC` | `HBAR` — switches between stablecoin and native HBAR payments

The spend counter, payment badge, and HashScan link all update automatically to reflect the active selection.

---

## Smoke Tests

```bash
# Testnet USDC route returns 402 with correct payment requirements
curl -si -X POST http://localhost:4021/v1/testnet/usdc/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"local-model","messages":[{"role":"user","content":"hi"}]}' \
  | grep -i payment

# Mainnet HBAR route returns 402
curl -si -X POST http://localhost:4021/v1/mainnet/hbar/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"local-model","messages":[{"role":"user","content":"hi"}]}' \
  | grep -i payment

# Verify testnet facilitator supports hedera:testnet
curl -s https://x402.org/facilitator/supported \
  | python3 -c "import sys,json; d=json.load(sys.stdin); print([k for k in d['kinds'] if 'hedera' in k.get('network','')])"

# Verify mainnet facilitator supports hedera:mainnet
curl -s https://api.blocky402.com/supported \
  | python3 -m json.tool

# LM Studio health
curl http://localhost:1234/v1/models
```

---

## Environment Variables

### Required — Testnet

| Variable | Description |
|---|---|
| `HEDERA_AGENT_ACCOUNT_ID` | Agent testnet wallet (e.g. `0.0.12345`) |
| `HEDERA_AGENT_PRIVATE_KEY` | Agent testnet ECDSA private key (`0x…`) |
| `HEDERA_SERVICE_ACCOUNT_ID` | Service testnet wallet |
| `HEDERA_SERVICE_PRIVATE_KEY` | Service testnet key — associate script only, not runtime |
| `LM_STUDIO_MODEL` | Model name as shown in LM Studio |

### Optional — Mainnet (required for Mainnet UI toggle)

| Variable | Description |
|---|---|
| `HEDERA_AGENT_MAINNET_ACCOUNT_ID` | Agent mainnet wallet (falls back to testnet account) |
| `HEDERA_AGENT_MAINNET_PRIVATE_KEY` | Agent mainnet ECDSA private key |
| `HEDERA_SERVICE_MAINNET_ACCOUNT_ID` | Service mainnet wallet (falls back to testnet account) |
| `HEDERA_SERVICE_MAINNET_PRIVATE_KEY` | Service mainnet key — associate script only, not runtime |

### Optional — Infrastructure

| Variable | Default | Description |
|---|---|---|
| `PORT` | `4021` | Inference service port |
| `AGENT_PORT` | `3001` | Agent UI port |
| `X402_TESTNET_FACILITATOR_URL` | `https://x402.org/facilitator` | Testnet facilitator override |
| `X402_MAINNET_FACILITATOR_URL` | `https://api.blocky402.com` | Mainnet facilitator override |
| `LM_STUDIO_BASE_URL` | `http://localhost:1234/v1` | LM Studio URL |
| `INFERENCE_SERVICE_URL` | `http://localhost:4021` | Service host — do **not** append `/v1` |

---

## Facilitator Support

| Facilitator                      | Hedera Testnet | Hedera Mainnet |
|----------------------------------|---|---|
| `x402.org` (x402 Foundation)     | ✓ | — |
| `api.blocky402.com` (BlockyDevs) | ✓ | ✓ |

The service uses `x402.org` for testnet routes and `api.blocky402.com` for mainnet routes. Both can be overridden via env vars.

---

## Limitations (by design)

This is a proof-of-concept. The following are intentional non-goals:

- **No persistent chat history** — conversation resets on page refresh.
- **No per-token metering** — flat $0.001 per request regardless of prompt length.
- **No streaming inference** — the full response is returned after payment settles.
- **Single-user** — one agent wallet shared for all browser sessions.
- **HBAR on testnet** — the x402.org testnet facilitator may not support HBAR; use the BlockyDevs testnet endpoint (`api.testnet.blocky402.com`) if needed.

---

## References

- [x402 Protocol Specification v2](https://github.com/x402-foundation/x402/blob/main/specs/x402-specification-v2.md)
- [Hedera Exact Scheme Spec](https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_hedera.md)
- [x402 on Hedera — Hedera Docs](https://docs.hedera.com/solutions/ai/x402)
- [x402.org Facilitator](https://docs.x402.org/core-concepts/facilitator)
- [BlockyDevs Facilitator](https://blocky402.com)
- [Hedera Agent Kit JS Quickstart](https://docs.hedera.com/solutions/ai/agent-kit/js/quickstart)
- [Vercel AI SDK — OpenAI Provider](https://ai-sdk.dev/providers/ai-sdk-providers/openai)
- [LM Studio OpenAI Compatibility](https://lmstudio.ai/docs/developer/openai-compat/chat-completions)
