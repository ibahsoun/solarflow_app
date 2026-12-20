export interface UploadParams {
  buffer: Buffer;
  mimeType: string;
  /** Logical folder within the bucket, e.g. "site-surveys/<id>/roof". */
  keyPrefix: string;
  /** Original filename — used only to preserve a readable extension. */
  filename: string;
}

/**
 * Storage abstraction so the persistence layer (Supabase today, S3 later) is
 * swappable. Upload returns the object KEY (path within the bucket) — never a
 * public URL; callers persist the key and mint signed URLs on demand.
 */
export abstract class StorageService {
  abstract upload(params: UploadParams): Promise<{ key: string }>;
  abstract createSignedUrl(key: string, expiresInSeconds?: number): Promise<string>;
  abstract remove(keys: string[]): Promise<void>;
}
