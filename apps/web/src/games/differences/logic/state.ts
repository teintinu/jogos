export function diffFoundSet(found: readonly number[]): Set<number> {
  return new Set(found);
}

export function diffStatus(found: number, total: number, mistakes: number): string {
  const base = `${found}/${total} diferenças`;
  return mistakes > 0 ? `${base} · ${mistakes} erro(s)` : base;
}
