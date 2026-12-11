import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import type { ChatTurn } from "@/lib/gemini";
import { askPeekaMinConsultant } from "@/lib/peekamin";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json(
      { error: "Hanya Owner yang dapat mengakses PeekaMin AI." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      message?: string;
      history?: ChatTurn[];
    };
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message) {
      return NextResponse.json({ error: "Pertanyaan tidak boleh kosong." }, { status: 400 });
    }

    const history = Array.isArray(body.history)
      ? body.history.filter(
          (item): item is ChatTurn =>
            Boolean(item) &&
            (item.role === "user" || item.role === "assistant") &&
            typeof item.message === "string"
        )
      : [];

    const result = await askPeekaMinConsultant({ message, history });
    return NextResponse.json({
      reply: result.reply,
      usedAi: result.usedAi,
      notice: result.notice,
    });
  } catch (err) {
    console.error("PeekaMin consultant error:", err);
    return NextResponse.json(
      { error: "Gagal memproses konsultasi PeekaMin." },
      { status: 500 }
    );
  }
}
