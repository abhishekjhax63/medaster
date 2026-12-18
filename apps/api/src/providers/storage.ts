import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { env } from '../env.js';
import { resolveStoragePath } from '../lib/storagePath.js';

export interface StorageDriver {
  readonly name: string;
  save(params: StorageSaveParams): Promise<{ key: string; sizeBytes: number }>;
  read(key: string): Promise<Buffer>;
  /** Public/served URL for a stored object, if the driver can generate one. */
  urlFor(key: string): string | null;
}

interface StorageSaveParams {
  userId: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}

/**
 * Local disk driver — default for development. Files are stored outside the
 * web root and only served through authenticated API endpoints, so uploaded
 * prescriptions are never publicly enumerable.
 */
class LocalStorageDriver implements StorageDriver {
  readonly name = 'local';
  constructor(private readonly baseDir: string) {}

  private safeKey(key: string): string {
    return resolveStoragePath(this.baseDir, key);
  }

  async save({ userId, fileName, buffer }: StorageSaveParams): Promise<{ key: string; sizeBytes: number }> {
    const ext = fileName.includes('.') ? fileName.slice(fileName.lastIndexOf('.')) : '';
    const key = join(userId, `${randomUUID()}${ext}`);
    const target = this.safeKey(key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, buffer);
    return { key, sizeBytes: buffer.byteLength };
  }

  async read(key: string): Promise<Buffer> {
    return readFile(this.safeKey(key));
  }

  urlFor(key: string): string | null {
    return `/api/v1/documents/${encodeURIComponent(key)}`;
  }
}

function buildDriver(): StorageDriver {
  if (env.storageDriver === 's3') {
    throw new Error('S3 storage is not implemented. Set STORAGE_DRIVER=local until an object-storage adapter is installed.');
  }
  return new LocalStorageDriver(env.storageLocalDir);
}

export const storage: StorageDriver = buildDriver();
