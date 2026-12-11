import { NextResponse } from "next/server";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB batas aman payload

function sanitizeFolder(rawFolder: string | null): "qc" | "editions" {
  return rawFolder === "editions" ? "editions" : "qc";
}

function extFromMime(mime: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  return "jpg";
}

async function tryUploadToSupabaseStorage(
  buffer: Buffer,
  contentType: string,
  objectPath: string
): Promise<string | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return null;
  }

  try {
    const uploadUrl = `${supabaseUrl}/storage/v1/object/uploads/${objectPath}`;
    const res = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${supabaseKey}`,
        apikey: supabaseKey,
        "Content-Type": contentType,
        "x-upsert": "true",
      },
      body: new Uint8Array(buffer),
    });

    if (!res.ok) {
      return null;
    }

    return `${supabaseUrl}/storage/v1/object/public/uploads/${objectPath}`;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const folder = sanitizeFolder(searchParams.get("folder"));
    const contentTypeHeader = request.headers.get("content-type") || "";

    let buffer: Buffer;
    let mimeType = "image/jpeg";

    if (contentTypeHeader.includes("application/json")) {
      const body = (await request.json()) as { dataUrl?: string };
      const dataUrl = typeof body.dataUrl === "string" ? body.dataUrl : "";
      const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      if (!match) {
        return NextResponse.json({ error: "Format dataUrl gambar tidak valid." }, { status: 400 });
      }
      mimeType = match[1].toLowerCase();
      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        return NextResponse.json({ error: "Format gambar harus JPG, PNG, WebP, atau GIF." }, { status: 400 });
      }
      buffer = Buffer.from(match[2], "base64");
    } else {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "File gambar tidak ditemukan." }, { status: 400 });
      }
      mimeType = (file.type || "image/jpeg").toLowerCase();
      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        return NextResponse.json({ error: "Format gambar harus JPG, PNG, WebP, atau GIF." }, { status: 400 });
      }
      const arrayBuffer = await file.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);
    }

    if (buffer.byteLength === 0) {
      return NextResponse.json({ error: "File gambar kosong." }, { status: 400 });
    }
    if (buffer.byteLength > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "Ukuran gambar terlalu besar (maksimal 4MB)." }, { status: 400 });
    }

    const ext = extFromMime(mimeType);
    const objectPath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    // Jika Supabase Storage dikonfigurasi, simpan ke bucket `uploads`
    const supabasePublicUrl = await tryUploadToSupabaseStorage(buffer, mimeType, objectPath);
    if (supabasePublicUrl) {
      return NextResponse.json({ url: supabasePublicUrl, storage: "supabase" });
    }

    // Fallback Vercel-safe (tanpa menulis ke filesystem /public/uploads):
    // Kembalikan Base64 Data URL hasil kompresi client
    const base64Url = `data:${mimeType};base64,${buffer.toString("base64")}`;
    return NextResponse.json({ url: base64Url, storage: "base64" });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "Gagal memproses upload gambar." }, { status: 500 });
  }
}
