# ai-delivery-sandbox

Target application for the AI Software Delivery Platform MVP: a fullscreen landing page for a fictional event (Northlight Festival), changed only through Jira tickets that an AI agent turns into pull requests.

Not a real festival - all names and content are fictional.

**What this repo is for and how the pipeline works:** [docs/proposal.md](docs/proposal.md).

## See it in action

A change request goes from a GitHub issue to a live change, with no code written by hand:

1. A requester opens a **Change request** issue and the `ai-pilot` label is added.
2. The **AI agent** workflow runs: the agent edits the code, then the checks and the diff gate run.
3. The agent opens a pull request with the risk level (here `risk:R0`, content only) and comments on the issue.
4. A human reviews and merges; GitHub Pages deploys the new version.

![Demo: from issue to pull request to the live site](docs/media/demo.gif)

Sped up. [Higher-quality MP4](docs/media/demo.mp4).

## Run locally

```sh
nvm use                         # Node from .nvmrc
corepack enable                 # pnpm version from package.json
pnpm install --frozen-lockfile
pnpm dev                        # http://localhost:5173
```

## Checks

```sh
pnpm lint
pnpm format:check
pnpm type-check
pnpm test
pnpm build
pnpm exec playwright install chromium   # once
pnpm test:e2e
```

`pnpm test:e2e` builds and serves the app itself. Set `BASE_URL` to run the same smoke tests against a deployed preview or staging URL.

## How changes reach this repo

GitHub Issues stand in for Jira.

1. A requester opens an issue with the **Change request** form.
2. A maintainer adds the `ai-pilot` label. Only people with triage access can add labels, so nothing runs without a maintainer.
3. [.github/workflows/agent.yml](.github/workflows/agent.yml) turns the issue into a ticket and runs a coding agent on an ephemeral runner, following [AGENTS.md](AGENTS.md). The agent step has no GitHub credentials.
4. A deterministic gate ([scripts/gate.ts](scripts/gate.ts)) checks the diff against [policy/policy.json](policy/policy.json) and assigns a risk level (R0-R3). The gate, policy and report scripts run from a copy taken before the agent starts.
5. Depending on the result, the pipeline opens a PR (draft for R2 or failing checks), asks the requester questions, or blocks - and comments on the issue either way.
6. A developer reviews and merges. The pipeline can't approve or merge.

Branch protection on `main` requires the PR checks and a review.

### Setup

| What | Where |
|---|---|
| GitHub App with Contents, Pull requests and Issues (read and write), installed on this repo only | GitHub settings |
| `AI_AGENT_APP_CLIENT_ID` | Repository variable |
| `AI_AGENT_APP_PRIVATE_KEY` | Repository secret |
| `ANTHROPIC_API_KEY` | Repository secret |
| `AGENT_MODEL`, `AGENT_MAX_BUDGET_USD` (optional) | Repository variables |
| Labels | `scripts/setup-labels.sh` (once) |
