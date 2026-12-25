import { todasContas } from "@/lib/todas-contas";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase-env";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { eSuperAdmin, rotuloAutorConta } from "@/lib/gestao-auth";
import { ANO_LECTIVO } from "@/lib/admissao";
import { calcularResultadoPauta } from "@/lib/resultado-pauta";
import { gravarAvaliacao } from "@/lib/avaliacao-cadeira";
import { eModelo, type ModeloAvaliacao } from "@/lib/media-frequencia";

export const dynamic = "force-dynamic";

function sessaoSupabase() {
  const cookieStore = cookies();
  return createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {
        /* rota só de leitura de sessão — não define cookies novos */
      },
    },
  });
}

/** O docente escreve o nome que aparece na pauta pública: actualiza-o em todas as linhas dele nesta pauta */
export async function PATCH(request: Request) {
  const supabase = sessaoSupabase();
  const user = (await supabase.auth.getUser()).data.user;
  if (!user) return NextResponse.json({ error: "Sessão expirada. Inicie sessão novamente." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const curso = String(body?.curso || "");
  const cadeiraCodigo = String(body?.cadeiraCodigo || "");
  const regime = body?.regime === "pos-laboral" ? "pos-laboral" : "diurno";
  const nome = String(body?.docenteNome || "").trim().slice(0, 80);
  if (!curso || !cadeiraCodigo || !nome) return NextResponse.json({ error: "Escreva o nome do docente." }, { status: 400 });
  if (!eSuperAdmin(user)) {
    const { data: atribuicao } = (await getSupabaseAdmin()?.from("docencia_cadeiras").select("id").eq("docente_id", user.id).eq("curso", curso).eq("cadeira_codigo", cadeiraCodigo).limit(1).maybeSingle()) ?? {};
    if (!atribuicao) return NextResponse.json({ error: "Esta cadeira não lhe está atribuída." }, { status: 403 });
  }
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "Chave de serviço do Supabase não configurada no servidor." }, { status: 503 });
  const { error } = await admin.from("estudantes_notas").update({ docente_nome: nome }).eq("docente_id", user.id).eq("curso", curso).eq("cadeira_codigo", cadeiraCodigo).eq("regime", regime);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}

function numOuNull(v: unknown): number | null {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(20, Math.round(n * 10) / 10));
}

/**
 * Lança ou actualiza a nota de um estudante numa cadeira. Só é permitido a
 * super-admin ou a um docente com essa cadeira atribuída em
 * docencia_cadeiras — a escrita real usa a chave de serviço porque o
 * docente não é o dono da linha (o dono é o estudante avaliado).
 */
export async function POST(request: Request) {
  const supabase = sessaoSupabase();
  const { data: sessao } = await supabase.auth.getUser();
  const user = sessao.user;
  if (!user) {
    return NextResponse.json({ error: "Sessão expirada. Inicie sessão novamente." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  let estudanteId = String(body?.estudanteId || "");
  const numeroEstudante = String(body?.numeroEstudante || "").trim();
  const nomeEstudante = String(body?.nomeEstudante || "").trim();
  const curso = String(body?.curso || "");
  const cadeiraCodigo = String(body?.cadeiraCodigo || "");
  const cadeiraNome = String(body?.cadeiraNome || "").trim();
  const regime = body?.regime === "pos-laboral" ? "pos-laboral" : "diurno";
  const ano = Number(body?.ano) || null;
  const semestre = Number(body?.semestre) || null;
  // Frequência vai logo ao estudante; semestral e exame final são linhas próprias, para o DP assinar
  const tipoPauta = ["semestral", "exame_final"].includes(String(body?.tipoPauta)) ? String(body.tipoPauta) : "frequencia";

  if (!numeroEstudante || !nomeEstudante || !curso || !cadeiraCodigo || !cadeiraNome) {
    return NextResponse.json({ error: "Preencha o estudante e a cadeira." }, { status: 400 });
  }

  if (!eSuperAdmin(user)) {
    // Com o cliente de serviço: o da sessão procura no esquema público e recusava todos os docentes
    const { data: atribuicao, error: atribuicaoErro } = (await getSupabaseAdmin()
      ?.from("docencia_cadeiras")
      .select("id")
      .eq("docente_id", user.id)
      .eq("curso", curso)
      .eq("cadeira_codigo", cadeiraCodigo)
      .limit(1)
      .maybeSingle()) ?? { data: null, error: null };
    if (atribuicaoErro || !atribuicao) {
      return NextResponse.json(
        { error: "Esta cadeira não lhe está atribuída — peça à Gestão para a atribuir primeiro." },
        { status: 403 }
      );
    }
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "Chave de serviço do Supabase não configurada no servidor." },
      { status: 503 }
    );
  }

  // Resolver a conta pelo número de estudante — NUNCA criar uma conta nova
  // aqui: um login com email/password adivinháveis a partir do número de
  // estudante (visível em qualquer pauta) seria uma conta que qualquer
  // colega ou docente conseguiria calcular e usar. Se o estudante ainda não
  // se registou, o docente é avisado a pedir-lhe para se registar em /entrar
  // (esse registo já o liga à turma automaticamente).
  // A conta tem de ser a do número de estudante: a que o navegador manda só vale se conferir
  const numeroDe = (u?: { app_metadata?: Record<string, unknown> } | null) => String(u?.app_metadata?.esj_numero_estudante || "").toUpperCase();
  if (estudanteId && numeroDe((await admin.auth.admin.getUserById(estudanteId)).data.user) !== numeroEstudante.toUpperCase()) estudanteId = "";

  if (!estudanteId) {
    const { data: lista } = await todasContas(admin);
    const existente = (lista?.users || []).find(
      (u) => numeroDe(u) === numeroEstudante.toUpperCase()
    );
    if (existente) estudanteId = existente.id;
  }

  if (!estudanteId) {
    return NextResponse.json(
      {
        error:
          "Este estudante ainda não tem conta registada no site — peça-lhe para se registar em /entrar antes de lançar a nota.",
      },
      { status: 404 }
    );
  }

  let teste1 = numOuNull(body?.teste1);
  let teste2 = numOuNull(body?.teste2);
  let trabalho = numOuNull(body?.trabalho);
  const exameNormal = numOuNull(body?.exameNormal);
  let recorrencia = numOuNull(body?.exameRecorrencia);

  // Tudo automático: média e resultado saem sempre das notas do docente, nunca de valores enviados
  // 2.º trabalho e recuperações: o que não vem no pedido fica como está gravado
  const EXTRAS = ["teste3", "teste4", "trabalho2", "trabalho3", "trabalho4"] as const;
  const { data: gravada } = await admin
    .from("estudantes_notas")
    .select([...EXTRAS, "avaliacao", "exame_recorrencia"].join(","))
    .match({ estudante_id: estudanteId, curso, cadeira_codigo: cadeiraCodigo, ano_lectivo: ANO_LECTIVO, tipo_pauta: tipoPauta })
    .maybeSingle();
  const extras = Object.fromEntries(
    EXTRAS.map((c) => [c, body && c in body ? numOuNull(body[c]) : ((gravada as Record<string, number | null> | null)?.[c] ?? null)])
  ) as Record<(typeof EXTRAS)[number], number | null>;

  let avaliacao = eModelo(body?.avaliacao) ? body.avaliacao : ((gravada as { avaliacao?: ModeloAvaliacao | null } | null)?.avaliacao ?? null);

  const texto = (n: number | null) => (n === null ? "" : String(n));
  // O que não vem no pedido fica como está gravado
  if (!(body && "exameRecorrencia" in body)) recorrencia = (gravada as { exame_recorrencia?: number | null } | null)?.exame_recorrencia ?? null;
  const chave = { estudante_id: estudanteId, curso, cadeira_codigo: cadeiraCodigo, ano_lectivo: ANO_LECTIVO };

  // Na semestral os testes e trabalhos são os da frequência; só o exame vem do pedido
  if (tipoPauta === "semestral") {
    const { data: f } = await admin
      .from("estudantes_notas")
      .select("teste1,teste2,trabalho,teste3,teste4,trabalho2,trabalho3,trabalho4,avaliacao")
      .match({ ...chave, tipo_pauta: "frequencia" })
      .maybeSingle();
    if (f) {
      ({ teste1, teste2, trabalho } = f);
      Object.assign(extras, Object.fromEntries(EXTRAS.map((c) => [c, f[c]])));
      avaliacao = f.avaliacao;
    }
  }
  const comExtras = () => ({ ...(Object.fromEntries(EXTRAS.map((c) => [c, texto(extras[c])])) as Record<(typeof EXTRAS)[number], string>), avaliacao });
  const calculo = calcularResultadoPauta(texto(teste1), texto(teste2), texto(trabalho), texto(exameNormal), { ...comExtras(), recorrencia: texto(recorrencia) });
  if (!calculo.podeRecorrencia) recorrencia = null;
  const mediaFinal = calculo.mediaFinal;
  const resultado: string = calculo.resultado;

  // A turma do estudante dentro do curso (vazia quando só há uma)
  const { data: naTurma } = await admin.from("turma_estudantes").select("turma").eq("numero_estudante", numeroEstudante).limit(1);
  const turmaEstudante = naTurma?.[0]?.turma ?? null;

  const tentarUpsert = async (resVal: string, comTipo = true): Promise<any> => {
    const resposta = await admin.from("estudantes_notas").upsert(
      {
        ...(comTipo ? { tipo_pauta: tipoPauta } : {}),
        estudante_id: estudanteId,
        numero_estudante: numeroEstudante,
        nome_estudante: nomeEstudante,
        curso,
        cadeira_codigo: cadeiraCodigo,
        cadeira_nome: cadeiraNome,
        regime,
        ano,
        semestre,
        teste1,
        teste2,
        trabalho,
        ...extras,
        avaliacao,
        exame_normal: exameNormal,
        exame_recorrencia: recorrencia,
        media_final: mediaFinal,
        resultado: resVal,
        docente_id: user.id,
        docente_nome: String(body?.docenteNome || "").trim().slice(0, 80) || rotuloAutorConta(user),
        // Frequência actualiza em tempo real no painel do estudante; a pauta
        // final (e /pautas público) só depois da aprovação do DP (publicado).
        // Cada novo lançamento/alteração do docente volta a exigir aprovação.
        publicado: false,
        assinada_em: null,
        assinada_por: null,
        ano_lectivo: ANO_LECTIVO,
        turma: turmaEstudante,
        updated_at: new Date().toISOString(),
      },
      { onConflict: `estudante_id,curso,cadeira_codigo,ano_lectivo${comTipo ? ",tipo_pauta" : ""}` }
    );
    // Base ainda sem supabase/notas-tipo-pauta.sql: grava como antes, numa só linha
    if (comTipo && /no unique or exclusion constraint/i.test(resposta.error?.message ?? "")) return tentarUpsert(resVal, false);
    return resposta;
  };

  let { error } = await tentarUpsert(resultado);

  // Fallback se a tabela no Postgres ainda tiver a check constraint antiga
  if (error && /check constraint|estudantes_notas_resultado_check/i.test(error.message)) {
    let fallback = "Em Frequência";
    if (resultado === "Dispensado" || resultado === "Aprovado") fallback = "Aprovado";
    else if (resultado === "Reprovado" || resultado === "Excluído") fallback = "Reprovado";
    else fallback = "Em Frequência";

    const retry = await tentarUpsert(fallback);
    error = retry.error;
  }

  if (error) {
    if (/Could not find the table|PGRST205|schema cache/i.test(error.message)) {
      return NextResponse.json(
        { error: "A tabela de notas ainda não existe.", needsSchema: true },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (tipoPauta === "frequencia" && avaliacao) await gravarAvaliacao(admin, curso, regime, cadeiraCodigo, avaliacao);

  // A semestral já guardada acompanha a frequência; se mudar, volta a precisar de aprovação
  if (tipoPauta === "frequencia") {
    const { data: s } = await admin
      .from("estudantes_notas")
      .select("id,teste1,teste2,trabalho,teste3,teste4,trabalho2,trabalho3,trabalho4,avaliacao,exame_normal,exame_recorrencia")
      .match({ ...chave, tipo_pauta: "semestral" })
      .maybeSingle();
    const novas = { teste1, teste2, trabalho, ...extras, avaliacao };
    if (s && (Object.keys(novas) as (keyof typeof novas)[]).some((c) => s[c] !== novas[c])) {
      const semestral = calcularResultadoPauta(texto(teste1), texto(teste2), texto(trabalho), texto(s.exame_normal), { ...comExtras(), recorrencia: texto(s.exame_recorrencia) });
      const { error: erroSemestral } = await admin
        .from("estudantes_notas")
        .update({ ...novas, exame_recorrencia: semestral.podeRecorrencia ? s.exame_recorrencia : null, media_final: semestral.mediaFinal, resultado: semestral.resultado, publicado: false, assinada_em: null, assinada_por: null, updated_at: new Date().toISOString() })
        .eq("id", s.id);
      if (erroSemestral) return NextResponse.json({ error: `A frequência ficou guardada, a semestral não: ${erroSemestral.message}` }, { status: 400 });
    }
  }

  return NextResponse.json({ ok: true });
}
