# ai-delivery-sandbox

Target application for the AI Software Delivery Platform MVP: a fullscreen landing page for a fictional event (Northlight Festival), changed only through Jira tickets that an AI agent turns into pull requests.

Not a real festival - all names and content are fictional.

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

1. A requester opens a Jira ticket with the pilot label.
2. The delivery platform runs a coding agent on an ephemeral GitHub Actions runner, following [AGENTS.md](AGENTS.md).
3. A deterministic gate checks the diff against [policy/policy.json](policy/policy.json) and assigns a risk level (R0-R3).
4. A pull request is opened with a preview; the requester accepts it and, depending on the risk level, a developer reviews it.

Branch protection on `main` requires the PR checks and a review.
