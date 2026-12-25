import { NextRequest, NextResponse } from "next/server";

const TIPOS_DOCUMENTO = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".doc": "application/msword",
};

function urlPermitida(url: string) {
  if (/^https:\/\/([a-z0-9-]+\.)*esj\.ac\.mz\//i.test(url)) return true;
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
  if (supabase && url.startsWith(`${supabase}/storage/`)) return true;
  // Ficheiros gravados antes do login próprio
  if (url.startsWith("https://supabase.visualdesignmoz.com/storage/")) return true;
  return false;
}

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("url");
  if (!url || !urlPermitida(url)) {
    return NextResponse.json({ error: "URL inválido" }, { status: 400 });
  }

  try {
    const remoto = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Referer: "https://esj.ac.mz/",
        Accept:
          "application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      },
      redirect: "follow",
    });

    if (!remoto.ok) {
      return new NextResponse("Documento indisponível", { status: remoto.status });
    }

    // Só PDF e Word; o tipo é sempre posto aqui, nunca o que o outro lado mandar
    const tipo = (remoto.headers.get("Content-Type") || "").split(";")[0].trim();
    const caminho = url.split(/[?#]/)[0].toLowerCase();
    const contentType = Object.entries(TIPOS_DOCUMENTO).find(([ext, mime]) => caminho.endsWith(ext) || tipo === mime)?.[1];
    if (!contentType) return new NextResponse("Só se abrem documentos PDF ou Word", { status: 415 });

    return new NextResponse(remoto.body, {
      headers: {
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return new NextResponse("Erro ao obter o documento", { status: 502 });
  }
}
