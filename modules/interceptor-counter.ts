import { defineWxtModule } from 'wxt/modules';

// Logs how many `afterEach` interceptors are registered on `wxt.hooks` every
// time the config is resolved. WXT itself only registers one (the auto-import
// module's), so this is how many times that interceptor runs per hook call.
export default defineWxtModule({
  name: 'repro:interceptor-counter',
  setup(wxt) {
    wxt.hooks.hook('config:resolved', () => {
      // `_after` is hookable's internal list of `afterEach` interceptors
      const count = (wxt.hooks as any)._after?.length ?? 0;
      console.log(`[repro] afterEach interceptors: ${count}`);
    });
  },
});
