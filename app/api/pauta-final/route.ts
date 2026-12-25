import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { umaPorCadeira } from "@/lib/nota-principal";
import { deLinha } from "@/lib/notas";
import { eSuperAdmin, eDocente } from "@/lib/gestao-auth";
import { imagensPorRotulo } from "@/lib/assinaturas";
import { prazoPassou } from "@/lib/prazo-propinas";

export const dynamic = "force-dynamic";

const recusa = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * Pauta de um curso/regime, só para estudantes dessa turma. No pós-laboral,
 * quem a secretaria marcou como não regularizado não vê a pauta, e as notas
 * dele aparecem «Bloqueado» aos colegas. Sem «frequencia», só o já aprovado;
 * com ela, vem também o que espera aprovação, sem exame, média final nem resultado.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const curso = String(body?.curso || "");
  const regime = String(body?.regime || "");
  const frequencia = body?.frequencia === true;
  // Cada pauta de fim de cadeira (semestral e exame final) à parte, sem juntar por estudante
  const porTipo = body?.porTipo === true && !frequencia;
  if (!curso || !regime) return recusa("Indique o curso e o regime", 400);

  const sessao = createServerSupabase();
  const user = sessao ? (await sessao.auth.getUser()).data.user : null;
  if (!user) return recusa("Entre no portal para ver a pauta", 401);
  // Só app_metadata: user_metadata pode ser alterado pelo próprio utilizador.
  const numero = String(user.app_metadata?.esj_numero_estudante || "").trim().toUpperCase();
  // Administração e docentes vêem qualquer pauta inteira; só o estudante precisa do número
  const gestor = eSuperAdmin(user) || eDocente(user);
  if (!numero && !gestor) {
    const pedido = await getSupabaseAdmin()?.from("pedidos_turma").select("estado").eq("user_id", user.id).maybeSingle();
    return recusa(
      pedido?.data?.estado === "pendente"
        ? "O seu pedido aguarda a aprovação da secretaria"
        : "A sua conta ainda não está ligada a um número de estudante. Contacte a Secretaria Académica",
      403
    );
  }

  const admin = getSupabaseAdmin();
  if (!admin) return recusa("As pautas estão temporariamente indisponíveis.", 503);
  const falha = () => recusa("As pautas estão temporariamente indisponíveis.", 503);

  if (!gestor) {
    const turma = await admin
      .from("turma_estudantes")
      .select("numero_estudante")
      .eq("numero_estudante", numero)
      .eq("curso", curso)
      .eq("regime", regime)
      .limit(1);
    if (turma.error) return falha();
    if (!turma.data.length) return recusa("Só pode ver a pauta do seu curso e regime", 403);
  }

  const devedores = new Set<string>();
  if (prazoPassou(regime) && !gestor) {
    const situacao = await admin.from("situacao_estudante").select("numero_estudante").eq("regularizado", false);
    if (situacao.error) return falha();
    for (const d of situacao.data) devedores.add(String(d.numero_estudante).toUpperCase());
    if (devedores.has(numero)) {
      return recusa(
        "Não pode ver a pauta porque tem propinas por pagar. Regularize a situação na Secretaria Académica",
        403
      );
    }
  }

  const linhas = [];
  // O Supabase devolve no máximo 1000 linhas por pedido
  for (let de = 0; ; de += 1000) {
    let consulta = admin.from("estudantes_notas").select("*").eq("curso", curso).eq("regime", regime);
    if (!frequencia) consulta = consulta.eq("publicado", true);
    const { data, error } = await consulta
      .order("cadeira_nome", { ascending: true })
      .order("nome_estudante", { ascending: true })
      .order("id")
      .range(de, de + 999);
    if (error) return falha();
    linhas.push(...data);
    if (data.length < 1000) break;
  }

  // Assinatura (imagem) do Director que aprovou cada pauta, para sair no fim dela
  // Cada imagem segue uma só vez em «imagens»; as pautas apontam para ela pelo índice
  const imagens: string[] = [];
  const indice = (imagem: string) => (imagens.includes(imagem) ? imagens.indexOf(imagem) : imagens.push(imagem) - 1);
  const assinaturas: Record<string, number> = {};
  const assinaturasDocente: Record<string, number> = {};
  const director = new Map<string, string>();
  const docente = new Map<string, string>();
  for (const l of linhas) {
    if (l.publicado) director.set(l.cadeira_codigo, l.assinada_por || "");
    if (l.publicado && l.docente_nome) docente.set(l.cadeira_codigo, l.docente_nome);
  }
  if (director.size || docente.size) {
    const imagemDe = await imagensPorRotulo(admin);
    director.forEach((autor, codigo) => {
      const imagem = (autor && imagemDe.director.get(autor)) || imagemDe.directorUnico;
      if (imagem) assinaturas[codigo] = indice(imagem);
    });
    docente.forEach((nome, codigo) => imagemDe.docente.has(nome) && (assinaturasDocente[codigo] = indice(imagemDe.docente.get(nome)!)));
  }

  const semNotas = { teste1: null, teste2: null, teste3: null, teste4: null, trabalho: null, trabalho2: null, trabalho3: null, trabalho4: null, participacao: null, notaFrequencia: null, estadoFrequencia: null };
  const semFinal = { exameNormal: null, exameRecorrencia: null, mediaFinal: null };
  return NextResponse.json({
    imagens,
    assinaturas,
    assinaturasDocente,
    linhas: (porTipo
      ? linhas.map(deLinha).filter((l) => l.tipoPauta === "semestral" || l.tipoPauta === "exame_final")
      : umaPorCadeira(linhas.map(deLinha), (n) => `${n.numeroEstudante}|${n.cadeiraCodigo}`, (n) => n.tipoPauta, (n) => n.publicado)
    ).map((l) => {
      if (devedores.has(l.numeroEstudante.toUpperCase())) return { ...l, ...semNotas, ...semFinal, resultado: "Bloqueado", bloqueado: true };
      return l.publicado ? l : { ...l, ...semFinal, resultado: "Em Frequência" };
    }),
  });
}
