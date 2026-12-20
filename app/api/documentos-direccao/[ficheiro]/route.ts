import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { pdfDoDocumento } from "@/lib/pauta-pdf";

export const dynamic = "force-dynamic";

/** PDF de um anúncio ou comunicado publicado (/api/documentos-direccao/12.pdf), para o site público. */
export async function GET(_: Request, { params }: { params: { ficheiro: string } }) {
  const admin = getSupabaseAdmin();
  const id = Number(/^(\d+)\.pdf$/.exec(params.ficheiro)?.[1]);
  if (!admin || !id) return NextResponse.json({ error: "Documento não encontrado" }, { status: 404 });

  const { data: d } = await admin
    .from("documentos_direccao")
    .select("tipo, titulo, texto, assinado_por, assinado_em, assinatura, codigo")
    .eq("id", id)
    .eq("estado", "publicado")
    .maybeSingle();
  if (!d) return NextResponse.json({ error: "Documento não encontrado" }, { status: 404 });

  const pdf = await pdfDoDocumento(
    { tipo: d.tipo, titulo: d.titulo, texto: d.texto, nome: d.assinado_por, data: d.assinado_em, codigo: d.codigo, assinatura: d.assinatura },
    await readFile(path.join(process.cwd(), "public", "esj-logo-mark.png"))
  );
  return new NextResponse(Buffer.from(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="documento-${id}.pdf"` },
  });
}
