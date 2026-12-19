# Minimal reproduction for wxt-dev/wxt#2866
`wxt dev` leaks: an auto-import interceptor that stacks up on every restart, a failed reload or restart that kills the dev server, and a handle that `server.stop()` leaves open. Files: `entrypoints/{background,content}.ts`, `wxt.config.ts`, `modules/interceptor-counter.ts`, `repro.ts`.

## Setup
```sh
bun install && bun run dev   # web-ext opens Chrome
git clone https://github.com/wxt-dev/wxt.git wxt && cd wxt && bun install
cd packages/wxt && bun run build && bun pm pack --destination <this repo>   # on main, then on fix/dev-server-lifecycle-leaks
cd <this repo> && bun add ./wxt-0.21.5.tgz   # main = before, PR branch = after
```
`package.json` installs `wxt@0.21.5` from npm, but on Windows that version ignores `wxt.config.ts` changes (#2861 is unreleased), so scenario 1 and the `wxt.config.ts` row of 2 need a local build. No Chrome installed? Add a git-ignored `web-ext.config.ts`: `export default { binaries: { chrome: 'C:/path/to/chrome.exe' } };`

## 1. Interceptor stacks up on every restart
`bun run dev`, save `wxt.config.ts` four times (wait for `Started dev server` each time), then save `entrypoints/content.ts`. `modules/interceptor-counter.ts` logs hookable's `afterEach` interceptor count on every `config:resolved`; WXT registers exactly one (auto-imports).

| `[repro] afterEach interceptors:` | start | four saves of `wxt.config.ts` | save of `content.ts` |
| --- | --- | --- | --- |
| main | 1 | 1 2, 2 3, 3 4, 4 5 | 5 |
| PR | 1 | 1 1, 1 1, 1 1, 1 1 | 1 |

## 2. A failed reload or restart kills the dev server

| While `bun run dev` runs... | main | PR |
| --- | --- | --- |
| append a blank line and `this is a syntax error` to `entrypoints/content.ts` | exits with code 1: `Error [SyntaxError]: Missing semicolon. (10:4)` | ` ERROR  Missing semicolon. (10:4)` once, stays up; fixing the file reloads it |
| replace `wxt.config.ts` with the broken snippet below | exits with code 1: `[Error: ParseError: ...wxt.config.ts:5:0]` | ` ERROR  ParseError: ...wxt.config.ts:5:0` once, stays up; saving a fixed config restarts it |
| add `modules/failing.ts` (snippet below) | `Config changed, restarting server...`, then exits with code 1: `Error: repro: module setup failed` | error logged once, stays up without a browser; the next file change (e.g. deleting the module) restarts it and reopens Chrome |

```ts
// wxt.config.ts, broken:
import { defineConfig } from 'wxt';

export default defineConfig({
  manifest: { name: 'repro',
// modules/failing.ts
import { defineWxtModule } from 'wxt/modules';
export default defineWxtModule({ name: 'repro-failing-module', setup() { throw new Error('repro: module setup failed'); } });
```

## 3. The process does not exit after `server.stop()`
The CLI has no stop command (Ctrl+C ends `wxt dev` at once on both versions), so `repro.ts` uses the programmatic API. Run `bun repro.ts` in a real terminal:
- main: prints `[repro] server.stop() resolved, end of script` and never returns to the prompt; the readline that listens for `o + enter` is still attached to stdin, so Ctrl+C is needed.
- PR: prints `[repro] process is exiting on its own` and exits with code 0 right away.

## Not reproducible
`Waiting for syntax error to be fixed...` is never reached with vite 6.4.6, 7.0.0, 7.3.7, 7.3.8, 8.2.0 or 8.4.4: `start()` rejects instead (`wxt dev` prints `Command failed after ... ms` and exits with code 1 on both versions), so the syntax-error watcher that the PR closes in `stop()` cannot be exercised.
Verified with main at b7cf19c5 (the PR's base) and the PR at d40705b9, on Windows 11 with Node 26.12.1, bun 1.4.5, vite 8.4.4, web-ext 10.10.0 and Chrome for Testing 160.0.8195.19.
