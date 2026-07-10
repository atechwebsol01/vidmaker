// Keyless free image generation via pollinations.ai (community-hosted FLUX).
// Used as the last-resort fallback so storyboarding always works, even with zero keys.

export async function pollinationsImage(
  prompt: string
): Promise<{ bytes: Buffer; mimeType: string }> {
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    prompt.slice(0, 1500)
  )}?width=1344&height=768&nologo=true&model=flux&seed=${Math.floor(Math.random() * 1e9)}`;

  const res = await fetch(url, {
    headers: { Accept: "image/*" },
    signal: AbortSignal.timeout(110_000),
  });
  if (!res.ok) {
    throw new Error(`free image service failed (${res.status})`);
  }
  const mimeType = res.headers.get("content-type") || "image/jpeg";
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length < 1000) {
    throw new Error("free image service returned an empty image");
  }
  return { bytes, mimeType: mimeType.split(";")[0] };
}
