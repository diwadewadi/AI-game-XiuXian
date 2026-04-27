export function slugifyName(name: string): string {
  return Array.from(name)
    .map((char) => char.charCodeAt(0).toString(36))
    .join("_");
}

export function createContentId(prefix: string, name: string): string {
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${slugifyName(name)}_${suffix}`;
}
