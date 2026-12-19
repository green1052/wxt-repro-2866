# Minimal reproduction for wxt-dev/wxt#2866

Three `wxt dev` bugs on WXT `main`, each fixed by PR #2866.

## Setup

```sh
bun install && bun run dev # web-ext opens Chrome
```

To use another Chrome binary, add a git-ignored `web-ext.config.ts`:

```ts
export default { binaries: { chrome: 'C:/path/to/chrome.exe' } };
```

## Reproduce

**1. The auto-import interceptor stacks up on every restart.** Save `wxt.config.ts` four times, waiting for `Started dev server` each time. `modules/interceptor-counter.ts` logs the `afterEach` interceptor count on every `config:resolved`.

- `main`: `1 2`, `2 3`, `3 4`, `4 5`
- PR: `1 1`, `1 1`, `1 1`, `1 1`

**2. A failed reload or restart kills the dev server.** While `bun run dev` is running, do one of these:

- Append `this is a syntax error` to `entrypoints/content.ts`.
- Replace `wxt.config.ts` with:

  ```ts
  import { defineConfig } from 'wxt';

  export default defineConfig({
    manifest: { name: 'repro',
  ```

- Add `modules/failing.ts`:

  ```ts
  import { defineWxtModule } from 'wxt/modules';

  export default defineWxtModule({
    name: 'repro-failing-module',
    setup() {
      throw new Error('repro: module setup failed');
    },
  });
  ```

- `main`: the dev server exits with code 1.
- PR: the error is logged once and the server stays up. The next save recovers.

**3. The process does not exit after `server.stop()`.** Run `bun repro.ts` in a real terminal.

- `main`: prints `end of script` and never returns to the prompt.
- PR: exits with code 0.

## Run against the PR

```sh
git clone https://github.com/wxt-dev/wxt.git wxt && cd wxt && bun install
cd packages/wxt && bun run build && bun pm pack --destination <this repo>
cd <this repo> && bun add ./wxt-0.21.5.tgz
```

Pack once on `main` and once on `fix/dev-server-lifecycle-leaks` to compare both.

`package.json` installs `wxt@0.21.5` from npm. On Windows that version ignores `wxt.config.ts` changes, so scenario 1 and the `wxt.config.ts` case of scenario 2 need the local build. The other cases reproduce with the npm version.

Not reproducible here: `Waiting for syntax error to be fixed...` was never reached with vite 6.4.6 to 8.4.4, so the syntax-error watcher the PR closes in `stop()` could not be exercised.

Verified with `main` at b7cf19c5 and the PR at d40705b9, on Windows 11 with Node 26.12.1, bun 1.4.5, vite 8.4.4, web-ext 10.10.0 and Chrome for Testing 160.
