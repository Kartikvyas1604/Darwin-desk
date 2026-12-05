# AI use disclosure

## Code

The code in this repository was written with Claude Code, Anthropic's AI coding agent, under human direction. People set the goals, chose the stack, ran the commands that touch testnets, and decided what to keep. The AI agents wrote and edited most of the code, tests, scripts and docs.

## Reviews and audits

Security reviews of `AgentGuardHook` were done by AI agents. They were not done by a human auditor, and the hook has no professional audit. One AI review found that the first version trusted an unauthenticated agent address in `hookData`. That version was replaced by the current one, which uses an EIP-712 signature (see [contracts/FEEDBACK.md](contracts/FEEDBACK.md), item 4). Do not treat AI review as equal to a human audit. Do not use this code with real funds.

## Runtime

The agents in `apps/desk-server` are rule-based. We found no LLM calls in `apps/desk-server/src`.

## Where specs and decisions live

The original build prompts and product spec are not committed to this repository. Design decisions and verification notes made during the build are in:

- [contracts/DECISIONS.md](contracts/DECISIONS.md)
- [contracts/README.md](contracts/README.md), section "Deviations from the spec"
- [apps/desk-server/ENS_NOTES.md](apps/desk-server/ENS_NOTES.md)
- [apps/hedera-spike/HEDERA_NOTES.md](apps/hedera-spike/HEDERA_NOTES.md)
