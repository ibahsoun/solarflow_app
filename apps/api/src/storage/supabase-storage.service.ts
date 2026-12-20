import { randomUUID } from "node:crypto";
import {
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { StorageService, type UploadParams } from "./storage.service";

/**
 * Supabase Storage implementation using the official @supabase/supabase-js SDK.
 * Uses the service-role key, so this only ever runs server-side. The client is
 * created lazily so the app boots even when Storage isn't configured yet.
 */
@Injectable()
export class SupabaseStorageService extends StorageService {
  private readonly bucket: string;
  private client: SupabaseClient | null = null;

  constructor(private readonly config: ConfigService) {
    super();
    this.bucket = config.getOrThrow<string>("SUPABASE_STORAGE_BUCKET");
  }

  private getClient(): SupabaseClient {
    if (this.client) return this.client;
    const url = this.config.get<string>("SUPABASE_URL");
    const serviceKey = this.config.get<string>("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) {
      throw new ServiceUnavailableException(
        "Supabase Storage is not configured (set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)",
      );
    }
    this.client = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return this.client;
  }

  private static extension(filename: string): string {
    const dot = filename.lastIndexOf(".");
    if (dot < 0) return "";
    const ext = filename.slice(dot + 1).toLowerCase();
    return /^[a-z0-9]{1,5}$/.test(ext) ? `.${ext}` : "";
  }

  async upload({ buffer, mimeType, keyPrefix, filename }: UploadParams): Promise<{ key: string }> {
    const objectKey = `${keyPrefix}/${randomUUID()}${SupabaseStorageService.extension(filename)}`;
    const { error } = await this.getClient()
      .storage.from(this.bucket)
      .upload(objectKey, buffer, {
        contentType: mimeType || "application/octet-stream",
        upsert: true,
      });
    if (error) {
      throw new InternalServerErrorException(`Storage upload failed: ${error.message}`);
    }
    return { key: objectKey };
  }

  async createSignedUrl(objectKey: string, expiresInSeconds = 3600): Promise<string> {
    const { data, error } = await this.getClient()
      .storage.from(this.bucket)
      .createSignedUrl(objectKey, expiresInSeconds);
    if (error || !data) {
      throw new InternalServerErrorException(`Failed to sign URL: ${error?.message ?? "unknown"}`);
    }
    return data.signedUrl;
  }

  async remove(keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    const { error } = await this.getClient().storage.from(this.bucket).remove(keys);
    if (error) {
      throw new InternalServerErrorException(`Storage delete failed: ${error.message}`);
    }
  }
}
