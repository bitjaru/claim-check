# Claim Check

A Forge app for Confluence and Jira. It flags risky health and finance claims in marketing copy, links each flag to the rule or guidance behind it, and can hold a Jira publish transition until the copy is fixed or a reviewer signs off.

Built for Atlassian Codegeist 2026 (Apps for Specialized Industries).

## What's in it
- **Confluence byline.** A count under the page title ("Claims: 8 to fix"). It opens a panel with each flag, why it's risky, what to try instead, and the source.
- **Jira panel and workflow validator.** "Claim check before publishing" blocks a transition while the work item or a linked Confluence page has unresolved high-risk claims.
- **Reviewer sign-off.** Tied to a fingerprint of the exact text, so any edit clears it.
- **Rovo agent.** "Claim Reviewer", plus three actions other agents can call: `scan-copy`, `scan-confluence-page` and `scan-jira-issue`.
- **Admin settings.** Rule packs, team phrases, and who can sign off.

The check itself is a deterministic rule engine (`src/engine`) with no LLM and no calls outside Atlassian. There are three rule packs:
- US health: FDA and FTC
- US finance: SEC, FINRA and FDIC
- Korea food and cosmetics: MFDS

## Try it
See [docs/TESTING.md](docs/TESTING.md) for sample copy and step-by-step instructions.

## Develop
Requires Node 24.23 (see `.nvmrc`). The Forge CLI is a dev dependency, so run it with `npx forge`.

```sh
npm install
npm test               # engine and ADF tests
npm run eval -- us     # score the rules on research/us-corpus.json
npx forge deploy
npx forge install
```

[research/EVAL.md](research/EVAL.md) explains how the rules were scored, including the caveats. The Korean test set isn't published.

## Not legal advice
Claim Check flags wording for review. It does not decide whether an ad is lawful; a qualified reviewer does. See [docs/TERMS.md](docs/TERMS.md) and [docs/PRIVACY.md](docs/PRIVACY.md).

## License
MIT
