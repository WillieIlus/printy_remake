// Node loader for store tests.
// 1) Maps the Nuxt "~/" alias to app/.
// 2) Loads JSON modules (the seed) as ES modules.
// 3) Treats the store as running in the browser: the store's persist() and hydrate() run only when import.meta.client
//    is true. The flag is set in the store source text only; the source file is unchanged.
import { pathToFileURL } from 'node:url'
import { resolve as pathResolve } from 'node:path'
const root = pathResolve(new URL('../../app/', import.meta.url).pathname)
export async function resolve(specifier, context, next) {
  if (specifier.startsWith('~/')) {
    const base = pathToFileURL(pathResolve(root, specifier.slice(2))).href
    const hasExt = /\.[a-z]+$/i.test(specifier)
    const url = hasExt ? base : base + '.ts'
    return { url, format: url.endsWith('.json') ? 'json' : undefined, shortCircuit: true }
  }
  return next(specifier, context)
}
export async function load(url, context, next) {
  if (url.endsWith('.json')) {
    const { readFile } = await import('node:fs/promises')
    const source = await readFile(new URL(url))
    return { format: 'module', source: `export default ${source.toString()};`, shortCircuit: true }
  }
  if (url.includes('/app/stores/prototype.ts')) {
    const { readFile } = await import('node:fs/promises')
    const { stripTypeScriptTypes } = await import('node:module')
    const text = (await readFile(new URL(url))).toString().replace(/import\.meta\.client/g, 'true')
    const stripped = stripTypeScriptTypes(text, { mode: 'transform' })
    return { format: 'module', source: stripped, shortCircuit: true }
  }
  return next(url, context)
}
