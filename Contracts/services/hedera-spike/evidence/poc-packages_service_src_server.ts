import { config } from 'dotenv';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import express, { type Request, type Response } from 'express';
import { paymentMiddleware } from '@x402/express';
import { createResourceServer } from './x402.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, '../../../.env') });

const PORT                      = parseInt(process.env.PORT ?? '4021');
const LM_STUDIO_BASE_URL        = process.env.LM_STUDIO_BASE_URL ?? 'http://localhost:1234/v1';
const TESTNET_SERVICE_ACCOUNT   = process.env.HEDERA_SERVICE_ACCOUNT_ID ?? '';
const MAINNET_SERVICE_ACCOUNT   = process.env.HEDERA_SERVICE_MAINNET_ACCOUNT_ID ?? process.env.HEDERA_SERVICE_ACCOUNT_ID ?? '';

if (!TESTNET_SERVICE_ACCOUNT) {
  console.error('✗ HEDERA_SERVICE_ACCOUNT_ID is required in .env');
  process.exit(1);
}

// $0.001 for both assets — USDC as Money string, HBAR as explicit AssetAmount (tinybars).
const USDC_PRICE = '$0.001';
const HBAR_PRICE = { asset: '0.0.0', amount: '100000' }; // 0.001 HBAR = 100,000 tinybars

async function checkLMStudio(): Promise<void> {
  try {
    const res = await fetch(`${LM_STUDIO_BASE_URL}/models`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { data?: unknown[] };
    if (!data.data || data.data.length === 0) throw new Error('No models loaded');
    console.log(`✓ LM Studio ready at ${LM_STUDIO_BASE_URL}`);
  } catch (err) {
    console.error(`✗ LM Studio not reachable at ${LM_STUDIO_BASE_URL}`);
    console.error('  Start LM Studio and load a model, then restart the service.');
    console.error('  Error:', err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

const testnetRS = createResourceServer('testnet');
const mainnetRS = createResourceServer('mainnet');

const app = express();
app.use(express.json({ limit: '10mb' }));

app.use(paymentMiddleware(
  {
    'POST /v1/testnet/usdc/chat/completions': {
      accepts: [{ scheme: 'exact', price: USDC_PRICE, network: 'hedera:testnet', payTo: TESTNET_SERVICE_ACCOUNT }],
      description: 'LLM inference — testnet USDC',
      mimeType: 'application/json',
    },
    'POST /v1/testnet/hbar/chat/completions': {
      accepts: [{ scheme: 'exact', price: HBAR_PRICE, network: 'hedera:testnet', payTo: TESTNET_SERVICE_ACCOUNT }],
      description: 'LLM inference — testnet HBAR',
      mimeType: 'application/json',
    },
  },
  testnetRS,
));

app.use(paymentMiddleware(
  {
    'POST /v1/mainnet/usdc/chat/completions': {
      accepts: [{ scheme: 'exact', price: USDC_PRICE, network: 'hedera:mainnet', payTo: MAINNET_SERVICE_ACCOUNT }],
      description: 'LLM inference — mainnet USDC',
      mimeType: 'application/json',
    },
    'POST /v1/mainnet/hbar/chat/completions': {
      accepts: [{ scheme: 'exact', price: HBAR_PRICE, network: 'hedera:mainnet', payTo: MAINNET_SERVICE_ACCOUNT }],
      description: 'LLM inference — mainnet HBAR',
      mimeType: 'application/json',
    },
  },
  mainnetRS,
));

async function proxyToLMStudio(req: Request, res: Response): Promise<void> {
  try {
    const upstream = await fetch(`${LM_STUDIO_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
    });

    res.status(upstream.status);

    const contentType = upstream.headers.get('content-type');
    if (contentType) res.setHeader('Content-Type', contentType);

    if (req.body.stream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      const reader = upstream.body!.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(value);
      }
      res.end();
    } else {
      res.json(await upstream.json());
    }
  } catch (err) {
    console.error('Proxy error:', err);
    res.status(502).json({ error: 'Upstream LM Studio error', detail: String(err) });
  }
}

for (const path of [
  '/v1/testnet/usdc/chat/completions',
  '/v1/testnet/hbar/chat/completions',
  '/v1/mainnet/usdc/chat/completions',
  '/v1/mainnet/hbar/chat/completions',
]) {
  app.post(path, proxyToLMStudio);
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', lmStudio: LM_STUDIO_BASE_URL, port: PORT });
});

await checkLMStudio();
app.listen(PORT, () => {
  console.log(`\n🚀 Inference service running on http://localhost:${PORT}`);
  console.log(`   Testnet: /v1/testnet/{usdc,hbar}/chat/completions`);
  console.log(`   Mainnet: /v1/mainnet/{usdc,hbar}/chat/completions`);
  console.log(`   Price: $0.001 USDC or 0.001 HBAR per request\n`);
});