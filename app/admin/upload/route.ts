import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { getClientIp } from "@/lib/admin-auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { sniffImage, MAX_IMAGE_BYTES } from "@/lib/image-sniff";
import { uploadProductImage } from "@/lib/storage";

const MAX_CONTENT_LENGTH = 3 * 1024 * 1024;

export async function POST(request: NextRequest) {
  if (!(await isAdmin())) {
    return new NextResponse(null, { status: 401 });
  }

  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin) {
    let originHost: string | null = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      originHost = null;
    }
    if (!originHost || originHost !== host) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json({ error: "Image upload is not configured." }, { status: 503 });
  }

  const ip = await getClientIp();
  const rl = checkRateLimit(`upload:${ip}`, 20, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const contentLengthHeader = request.headers.get("content-length");
  const contentLength = contentLengthHeader ? Number(contentLengthHeader) : NaN;
  if (!Number.isFinite(contentLength) || contentLength <= 0 || contentLength > MAX_CONTENT_LENGTH) {
    return NextResponse.json({ error: "File too large." }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: "File too large." }, { status: 413 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const sniffed = sniffImage(bytes);
  if (!sniffed) {
    return NextResponse.json({ error: "Unsupported file type." }, { status: 415 });
  }

  const url = await uploadProductImage(bytes, sniffed.mime, sniffed.ext);
  if (!url) {
    return NextResponse.json({ error: "Upload failed." }, { status: 502 });
  }

  await prisma.$transaction(async (tx) => {
    await writeAuditLog(tx, {
      action: "product.image_uploaded",
      entityType: "Product",
      entityId: "upload",
      details: `${sniffed.ext} ${bytes.length} bytes`,
    });
  });

  return NextResponse.json({ url }, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}