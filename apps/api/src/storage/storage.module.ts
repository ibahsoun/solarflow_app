import { Global, Module } from "@nestjs/common";
import { StorageService } from "./storage.service";
import { SupabaseStorageService } from "./supabase-storage.service";

/**
 * Binds the StorageService abstraction to the Supabase implementation. Swap the
 * `useClass` here to migrate to S3 later — call sites depend only on StorageService.
 */
@Global()
@Module({
  providers: [{ provide: StorageService, useClass: SupabaseStorageService }],
  exports: [StorageService],
})
export class StorageModule {}
