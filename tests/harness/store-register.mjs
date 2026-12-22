import { register } from 'node:module'
register('./store-loader.mjs', import.meta.url)
// persist() and hydrate() run only when import.meta.client is true (the browser). The harness sets the global
// before the store module loads; the store module is a separate module, so the flag is applied at the loader level.
