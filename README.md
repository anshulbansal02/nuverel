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

Use a Cloudflare account on Workers Free and sign in once with `pnpm exec cf auth login`. The two Workers use the same build setup and separate `workers.dev` URLs.

| Environment | Worker       | Command            |
| ----------- | ------------ | ------------------ |
| QA          | `nuverel-qa` | `pnpm deploy:qa`   |
| Production  | `nuverel`    | `pnpm deploy:prod` |

Add `--dry-run` to either command to validate a deploy locally without Cloudflare credentials. Verify changes on QA before explicitly deploying production from `main`.
