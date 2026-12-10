# Nuverel

Online fashion store for India. See the [project docs](docs/README.md) for launch scope and development decisions.

Use the Node version in `.node-version` and the pnpm version in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000).

Run `pnpm verify` before pushing. It checks formatting, lint, types, and both Worker builds. GitHub Actions runs it on pull requests and pushes to `main`, and checks that TanStack's generated route tree is up to date. Include `src/routeTree.gen.ts` when route changes regenerate it.

## Deploy

Deploy a verified `main` commit to private QA with the [Deploy QA workflow](docs/development-workflow.md#private-qa-deployment). For a local deployment, use a Cloudflare account on Workers Free and sign in with `pnpm exec cf auth login`. QA and production share the same build setup and use separate resources.

| Environment | Command            |
| ----------- | ------------------ |
| QA          | `pnpm deploy:qa`   |
| Production  | `pnpm deploy:prod` |

Add `--dry-run` to either command to validate a deploy locally without Cloudflare credentials. Verify changes on QA before explicitly deploying production from `main`.
