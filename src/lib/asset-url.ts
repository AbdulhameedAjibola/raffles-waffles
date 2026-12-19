export function assetUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  if (!base || !path.startsWith("/") || path.startsWith(base)) {
    return path;
  }
  return `${base}${path}`;
}
