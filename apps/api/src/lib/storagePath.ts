import { isAbsolute, relative, resolve, sep } from 'node:path';

export function resolveStoragePath(baseDir: string, key: string): string {
  const root = resolve(baseDir);
  const target = resolve(root, key);
  const relativePath = relative(root, target);
  if (
    !key ||
    key.includes('\0') ||
    !relativePath ||
    relativePath === '..' ||
    relativePath.startsWith(`..${sep}`) ||
    isAbsolute(relativePath)
  ) {
    throw new Error('Invalid storage key');
  }
  return target;
}
