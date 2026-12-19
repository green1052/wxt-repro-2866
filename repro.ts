// Stops the dev server through the programmatic API. The CLI has no "stop"
// command (Ctrl+C just kills the process), so the cleanup in `server.stop()` only
// matters for code that embeds the dev server: after `stop()` the process has to
// exit on its own.
//
// Run it in a real terminal: bun repro.ts
import { createServer } from 'wxt';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
process.on('beforeExit', () => console.log('[repro] process is exiting on its own'));

const server = await createServer();
await server.start(); // builds the extension, opens Chrome, starts the "o + enter" shortcut
await sleep(3000);
await server.stop(); // closes Chrome
console.log('[repro] server.stop() resolved, end of script');
