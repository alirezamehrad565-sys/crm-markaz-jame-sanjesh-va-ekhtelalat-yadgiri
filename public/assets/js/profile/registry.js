export function createProfileRegistry(descriptors = []) {
  const map = new Map();
  for (const d of descriptors) {
    if (!d || typeof d.key !== 'string' || d.key.length === 0 || typeof d.mount !== 'function') {
      throw new Error('descriptor نامعتبر — key و mount الزامی است');
    }
    if (map.has(d.key)) throw new Error(`کلید تب تکراری در رجیستری: ${d.key}`);
    map.set(d.key, d);
  }
  return {
    has: (key) => map.has(key),
    get: (key) => map.get(key) ?? null,
    keys: () => [...map.keys()],
    resolve: (key, ctx) => {
      const d = map.get(key);
      if (!d) return null;
      if (d.when && !d.when(ctx)) return null;
      return d;
    }
  };
}
