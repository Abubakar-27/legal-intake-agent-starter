# Contributing

Thanks for helping improve the Legal Intake Agent Starter. Community pull requests are welcome.

## Good first contributions

- Add clearer fact-extraction patterns in `src/lib/deterministic.ts`
- Improve prompt templates in `prompts/intake_scorer.ts`
- Add provider adapters in `src/lib/llm.ts`
- Add tests for edge cases in `tests/pipeline.test.ts`
- Improve the README quickstart and architecture diagram

## Ground rules

- Keep the starter single-agent and free of billing, auth, and multi-tenant layers.
- Do not commit real client data, API keys, `.env` files, or production databases.
- Keep outputs clearly labeled as intake pre-screens, not legal advice.
- Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` before opening a PR.

## Commercial work

Custom CRM integrations (Clio, HubSpot, GoHighLevel), voice intake agents, branded PDF briefs, and enterprise deployments are handled by DotXeven. For those requests, use the discovery call link at https://dotxeven.com rather than opening a community PR.

Built by Abubakar / DotXeven — https://dotxeven.com
