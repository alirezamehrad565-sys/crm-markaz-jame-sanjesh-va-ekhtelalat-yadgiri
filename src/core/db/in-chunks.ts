export const IN_PARAM_CHUNK = 90;

export function inParamChunks<T>(items: readonly T[], max: number = IN_PARAM_CHUNK): T[][] {
  if (items.length === 0) return [];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += max) chunks.push(items.slice(i, i + max));
  return chunks;
}

export function inPlaceholders(count: number): string {
  return new Array(count).fill('?').join(', ');
}
