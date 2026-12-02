> **Built by DotXeven (https://dotxeven.com) — Want us to deploy, customize, and integrate this AI Legal Intake Agent into your law firm's CRM? Book a free 30-min discovery call at https://dotxeven.com**

# Legal Intake Agent Starter

An open-source vertical AI agent starter for legal intake. It takes a client incident description plus jurisdiction, extracts structured facts, scores apparent viability from 1-100, flags missing evidence, and exports a structured JSON case brief with a Markdown narrative.

This is a clean, single-agent refactor: no billing, no multi-tenant auth, no client data. The LLM layer is provider-agnostic and can run against OpenAI, Anthropic, Gemini, or a local Ollama model through `LLM_BASE_URL`, `LLM_API_KEY`, and `LLM_MODEL`.

> Not legal advice. This starter is an intake pre-screen and always requires attorney review.

## Architecture

```mermaid
flowchart LR
    A["Legal Intake<br/>description + jurisdiction"] --> B["Fact Extraction<br/>structured facts"]
    B --> C["Viability Scoring<br/>1-100 score + flags"]
    C --> D["Case Brief<br/>structured JSON + Markdown"]
```

The prompt templates live in [`prompts/intake_scorer.ts`](./prompts/intake_scorer.ts). The deterministic fallback in [`src/lib/deterministic.ts`](./src/lib/deterministic.ts) keeps the pipeline usable offline and in tests.

## 3-step local Quickstart

### 1. Install dependencies

```bash
git clone https://github.com/Abubakar-27/legal-intake-agent-starter.git
cd legal-intake-agent-starter
npm install
```

### 2. Configure `.env.example`

Copy the example file and edit it:

```bash
cp .env.example .env.local
```

Keep `LLM_MODE=mock` for the zero-cost offline demo. To call a real model, set `LLM_MODE=live` and update:

```bash
LLM_BASE_URL=https://api.openai.com/v1
LLM_API_KEY=sk-your-key
LLM_MODEL=gpt-4o-mini
```

Examples for other providers are commented in `.env.example`:

- Anthropic: `https://api.anthropic.com`
- Gemini: `https://generativelanguage.googleapis.com/v1beta/openai`
- Local Ollama: `http://localhost:11434/v1` with `LLM_API_KEY=ollama`

### 3. Run it

```bash
npm run dev
```

Open `http://localhost:3000`, submit an incident description and jurisdiction, and inspect the JSON + Markdown case brief.

You can also verify the pipeline without a browser:

```bash
npm run dry-run
npm test
```

## API

`POST /api/intake`

```json
{
  "description": "I was rear-ended at a red light in Detroit on 2026-05-12. I have back pain and a police report.",
  "jurisdiction": "Michigan, USA"
}
```

Returns `{ ok: true, brief }` where `brief` contains `facts`, `viability` (`score`, `rating`, rationale, flags), `markdown`, `mode`, `promptVersion`, and `generatedAt`.

`GET /api/intake` is a lightweight health/check endpoint.

## **Open-Source Starter (Free) vs. Legal Intake Pro ($199)**

| Capability | Open-Source Starter (Free) | Legal Intake Pro ($199) |
| --- | --- | --- |
| Intake agent | Single-agent intake | Multi-tenant law firm workspaces |
| Scoring | Customizable scoring prompts in `prompts/intake_scorer.ts` | Tuned scoring models with firm-specific playbooks |
| Output | JSON + Markdown case brief export | Branded PDF brief generator |
| CRM | Manual copy/paste | Clio / HubSpot / GoHighLevel CRM webhook sync |
| Voice | Not included | Voice intake agent support |
| Deployment | Self-hosted | Deployed, customized, and integrated by DotXeven |
| Support | Community issues and PRs | Guided onboarding and discovery call |

## What is intentionally not included

- API keys, client records, uploaded documents, or production databases
- Stripe/billing logic, subscription reminders, and seat management
- Organization/team auth layers, admin panels, and multi-tenant firm keys
- Proprietary internal prompts and jurisdiction-specific legal rules

Add these only if your use case needs them. Custom CRM integrations and enterprise deployments are handled by DotXeven.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js app |
| `npm run build` | Production build |
| `npm run lint` | ESLint checks |
| `npm run typecheck` | TypeScript checks |
| `npm test` | Node test-runner pipeline checks |
| `npm run dry-run` | Sample offline pipeline execution |

## License

MIT. Copyright (c) 2026 Abubakar / DotXeven.

> **Built by DotXeven (https://dotxeven.com) — Want us to deploy, customize, and integrate this AI Legal Intake Agent into your law firm's CRM? Book a free 30-min discovery call at https://dotxeven.com**
