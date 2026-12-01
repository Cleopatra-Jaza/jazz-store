import { randomUUID } from "node:crypto";

export async function uploadProductImage(
  bytes: Uint8Array,
  mime: string,
  ext: string
): Promise<string | null> {
  try {
    const supabaseUrl = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = (process.env.SUPABASE_STORAGE_BUCKET || "product-images").trim();

    if (!supabaseUrl || !serviceKey) return null;

    let base: URL;
    try {
      base = new URL(supabaseUrl);
    } catch {
      return null;
    }
    if (base.protocol !== "https:") return null;

    const name = `${randomUUID()}.${ext}`;
    const uploadUrl = `${base.origin}/storage/v1/object/${bucket}/${name}`;

    const res = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        "Content-Type": mime,
        "x-upsert": "false",
      },
      body: bytes as BodyInit,
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      console.error("image upload failed", res.status);
      return null;
    }

    return `${base.origin}/storage/v1/object/public/${bucket}/${name}`;
  } catch {
    console.error("image upload failed");
    return null;
  }
}