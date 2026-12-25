import { NextResponse } from "next/server";
import { getOfficialOwnerIds, getSessionAccessState } from "@/lib/auth";

export const dynamic = "force-dynamic";

function forbidden(message: string) {
  return NextResponse.json({ error: message }, { status: 403 });
}

export async function GET() {
  const access = await getSessionAccessState();
  if (!access.ok) {
    return forbidden(access.message || "Akses ditolak. Khusus 2 Owner resmi.");
  }

  if (access.user.role !== "OWNER") {
    return forbidden("Akses ditolak. Fitur ini khusus untuk 2 Owner resmi.");
  }

  const officialOwnerIds = await getOfficialOwnerIds();
  if (!officialOwnerIds.includes(access.user.id)) {
    return forbidden("Akses ditolak. Akun Anda tidak termasuk dalam 2 Owner resmi.");
  }

  const botUrl = process.env.WA_BOT_URL?.trim().replace(/\/+$/, "");
  const botSecret = process.env.WA_BOT_SECRET?.trim();

  if (!botUrl || !botSecret) {
    return NextResponse.json(
      {
        error:
          "Konfigurasi WA_BOT_URL atau WA_BOT_SECRET belum diatur di environment server.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const upstreamRes = await fetch(`${botUrl}/qr`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${botSecret}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    if (upstreamRes.status === 401 || upstreamRes.status === 403) {
      return NextResponse.json(
        {
          error:
            "Autentikasi ke server bot WhatsApp ditolak. Periksa kecocokan WA_BOT_SECRET.",
        },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!upstreamRes.ok) {
      return NextResponse.json(
        {
          error:
            "Server bot WhatsApp sedang restart atau belum siap. Coba Refresh beberapa saat lagi.",
        },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    const payload = (await upstreamRes.json()) as {
      status?: unknown;
      qrDataUrl?: unknown;
    };

    const status =
      payload.status === "connected" ||
      payload.status === "qr" ||
      payload.status === "waiting"
        ? payload.status
        : "waiting";

    const qrDataUrl =
      status === "qr" &&
      typeof payload.qrDataUrl === "string" &&
      payload.qrDataUrl.startsWith("data:image/")
        ? payload.qrDataUrl
        : undefined;

    return NextResponse.json(
      qrDataUrl ? { status, qrDataUrl } : { status },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      {
        error:
          "Bot WhatsApp sedang restart atau tidak dapat dihubungi sementara. Coba lagi sebentar.",
      },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
