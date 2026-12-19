# Minimal reproduction for wxt-dev/wxt#2866

Reproduces three problems in `wxt dev` on WXT `main`, all fixed by PR #2866. (1) The auto-import `afterEach` interceptor stacks up on every restart. (2) A failed reload or restart (a syntax error saved into an entrypoint or `wxt.config.ts`, or a module whose `setup` throws) kills the dev server with exit code 1. (3) The process does not exit after `server.stop()` when using the programmatic API.

## Setup

```sh
bun install && bun run dev   # web-ext opens Chrome
```

No Chrome installed? Add a git-ignored `web-ext.config.ts`: `export default { binaries: { chrome: 'C:/path/to/chrome.exe' } };`

## Reproduce

| # | Steps | On `main` | With the PR |
| --- | --- | --- | --- |
| 1 | `bun run dev`, save `wxt.config.ts` four times (wait for `Started dev server` each time), then save `entrypoints/content.ts`; `modules/interceptor-counter.ts` logs the `afterEach` interceptor count on every `config:resolved` | `[repro] afterEach interceptors:` `1` at start; `1 2`, `2 3`, `3 4`, `4 5`; then `5` | `1` at start; `1 1`, `1 1`, `1 1`, `1 1`; then `1` |
| 2 | While `bun run dev` runs, append a blank line and `this is a syntax error` to `entrypoints/content.ts` | exits with code 1: `Error [SyntaxError]: Missing semicolon. (10:4)` | ` ERROR  Missing semicolon. (10:4)` once, stays up; fixing the file reloads it |
| 2 | replace `wxt.config.ts` with the broken snippet below | exits with code 1: `[Error: ParseError: ...wxt.config.ts:5:0]` | ` ERROR  ParseError: ...wxt.config.ts:5:0` once, stays up; saving a fixed config restarts it |
| 2 | add `modules/failing.ts` (snippet below) | `Config changed, restarting server...`, then exits with code 1: `Error: repro: module setup failed` | error logged once, stays up without a browser; the next file change (e.g. deleting the module) restarts it and reopens Chrome |
| 3 | `bun repro.ts` in a real terminal (the CLI has no stop command) | prints `[repro] server.stop() resolved, end of script` and never returns to the prompt; Ctrl+C is needed | prints `[repro] process is exiting on its own` and exits with code 0 right away |

```ts
// wxt.config.ts, broken:
import { defineConfig } from 'wxt';

export default defineConfig({
  manifest: { name: 'repro',
// modules/failing.ts
import { defineWxtModule } from 'wxt/modules';
export default defineWxtModule({ name: 'repro-failing-module', setup() { throw new Error('repro: module setup failed'); } });
```

## Run against the PR

```sh
git clone https://github.com/wxt-dev/wxt.git wxt && cd wxt && bun install
cd packages/wxt && bun run build && bun pm pack --destination <this repo>   # on main, then on fix/dev-server-lifecycle-leaks
cd <this repo> && bun add ./wxt-0.21.5.tgz   # main = before, PR branch = after
```

`package.json` installs `wxt@0.21.5` from npm, but on Windows that version ignores `wxt.config.ts` changes (#2861 is unreleased), so scenario 1 and the `wxt.config.ts` row of 2 need a local build.

Not reproducible: `Waiting for syntax error to be fixed...` is never reached with vite 6.4.6, 7.0.0, 7.3.7, 7.3.8, 8.2.0 or 8.4.4 (`start()` rejects instead and `wxt dev` exits with code 1 on both versions), so the syntax-error watcher the PR closes in `stop()` cannot be exercised.

Verified with main at b7cf19c5 (the PR's base) and the PR at d40705b9, on Windows 11 with Node 26.12.1, bun 1.4.5, vite 8.4.4, web-ext 10.10.0 and Chrome for Testing 160.0.8195.19.
