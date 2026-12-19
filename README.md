# Minimal reproduction

#2866

Stop the dev server with Ctrl+C before starting the next scenario.

## Reproduce

**1. The auto-import interceptor stacks up on every restart.** Save `wxt.config.ts` four times, waiting for `Started dev server` each time. `modules/interceptor-counter.ts` logs the `afterEach` interceptor count on every `config:resolved`: one line at startup and two per save, so `main` shows `1,1,2,2,3,3,4,4,5` in the terminal.

- `main`, the two lines after each save: `1 2`, `2 3`, `3 4`, `4 5`.
- PR: `1 1`, `1 1`, `1 1`, `1 1`.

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
- PR: the error is logged and the server stays up. In the module case the error was logged twice in 1 of 5 runs.

Then undo the trigger (fix the file, restore the config or delete the module) and save: on the PR the server recovers. A save that does not fix the cause was not tested.

**3. The process does not exit after `server.stop()`.** Run `bun repro.ts` in a real terminal.

- `main`: prints `end of script` and never returns to the prompt.
- PR: exits with code 0.

## Run against the PR

```sh
git clone https://github.com/wxt-dev/wxt.git wxt && cd wxt && bun install
git fetch origin pull/2866/head:fix/dev-server-lifecycle-leaks
cd packages/wxt && bun run build && bun pm pack --destination <this repo>
cd <this repo> && bun add ./wxt-0.21.5.tgz
```

`bun run build` may print `Up to date!`. Pack once on `main` and once on `fix/dev-server-lifecycle-leaks`. Delete `node_modules\wxt` in this repo before installing the other tarball; to return to the npm version, delete it and run `bun install`.

`package.json` installs `wxt@0.21.5` from npm. On Windows that version ignores `wxt.config.ts` changes, so scenario 1 and the `wxt.config.ts` case of scenario 2 need the local build. The other cases reproduce with the npm version.

Not reproducible here: `Waiting for syntax error to be fixed...` was never reached with vite 6.4.6 to 8.4.4, so the syntax-error watcher the PR closes in `stop()` could not be exercised.

Verified on Windows 11 with Node 26.12.1, bun 1.4.5, vite 8.4.4, web-ext 10.10.0 and Chrome for Testing 160: PR d40705b9 against `main` at b7cf19c5, and again at 24ce4f2a (3 commits later, same dev-server files).
