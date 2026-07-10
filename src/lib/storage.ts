import { createAdminClient } from "@/lib/supabase/admin";

const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "audio/wav": "wav",
  "audio/mpeg": "mp3",
};

/** Upload generated media to the public 'media' bucket; returns a public URL. */
export async function uploadMedia(
  bytes: Buffer,
  mimeType: string,
  prefix: string
): Promise<string> {
  const supabase = createAdminClient();
  const ext = EXT[mimeType] || "bin";
  const path = `${prefix}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage
    .from("media")
    .upload(path, bytes, { contentType: mimeType, upsert: false });
  if (error) throw new Error(`storage upload failed: ${error.message}`);
  const { data } = supabase.storage.from("media").getPublicUrl(path);
  return data.publicUrl;
}
