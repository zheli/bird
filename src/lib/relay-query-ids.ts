export const VIEWER_OPERATION = 'viewerQuery';
export const RELAY_BUNDLE_URL = /https:\/\/abs\.twimg\.com\/x-web\/[A-Za-z0-9_./-]+\.js/g;

const RELAY_BUNDLE_PATH = /^\/x-web\/[A-Za-z0-9_./-]+\.js$/;
const BUNDLE_REFERENCE = /["'\x60]((?:\.\/|assets\/)[A-Za-z0-9_/.-]+\.js)["'\x60]/g;
const VIEWER_DESCRIPTOR =
  /params:\s*\{\s*id:\s*["'\x60]([A-Za-z0-9_-]+)["'\x60]\s*,\s*metadata:\s*\{[^{}]*\}\s*,\s*name:\s*["'\x60]viewerQuery["'\x60]\s*,\s*operationKind:\s*["'\x60]query["'\x60]/;
const MAX_BUNDLES = 48;
const CONCURRENCY = 8;

function isRelayBundle(url: URL): boolean {
  return url.origin === 'https://abs.twimg.com' && RELAY_BUNDLE_PATH.test(url.pathname);
}

export async function discoverViewerId(
  fetchBundle: (url: string) => Promise<string>,
  bundles: string[],
): Promise<{ queryId: string; bundle: string } | undefined> {
  const pending = bundles.filter((url) => isRelayBundle(new URL(url)));
  const seen = new Set(pending);

  let offset = 0;
  while (offset < pending.length && offset < MAX_BUNDLES) {
    const batch = pending.slice(offset, Math.min(offset + CONCURRENCY, MAX_BUNDLES));
    offset += batch.length;
    const results = await Promise.allSettled(batch.map(async (url) => ({ url, js: await fetchBundle(url) })));
    for (const result of results) {
      if (result.status === 'rejected') {
        continue;
      }
      const { url, js } = result.value;
      const queryId = VIEWER_DESCRIPTOR.exec(js)?.[1];
      if (queryId) {
        return { queryId, bundle: url.split('/').at(-1) ?? url };
      }
      for (const [, reference] of js.matchAll(BUNDLE_REFERENCE)) {
        const child = new URL(reference, url);
        if (isRelayBundle(child) && !seen.has(child.href)) {
          seen.add(child.href);
          pending.push(child.href);
        }
      }
    }
  }
}
