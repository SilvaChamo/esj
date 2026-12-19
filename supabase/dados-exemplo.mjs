// Dados de exemplo da ESJ sobre as listas de Jornalismo que vêm com o projecto
// (supabase/turma-estudantes.sql e a pauta de admissão). Os nomes e números são os
// das listas; o que é inventado fica marcado: protocolos EX-…, e-mails @exemplo.invalid.
// As notas são fictícias: apagar antes de usar a sério.
//   node supabase/dados-exemplo.mjs            cria (pode repetir-se)
//   node supabase/dados-exemplo.mjs --2027     só as candidaturas de 2027, com escola, júri e sala
//   node supabase/dados-exemplo.mjs --apagar   retira o que este script criou (as listas ficam)
//   SENHA='…' node supabase/dados-exemplo.mjs --senha   dá a mesma palavra-passe aos estudantes de exemplo (não ao docente)
import assert from "node:assert";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import jiti from "jiti";
import { PDFDocument, StandardFonts } from "pdf-lib";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
process.loadEnvFile(".env.local");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  db: { schema: "esj" },
  auth: { autoRefreshToken: false, persistSession: false },
});
const ok = ({ data, error }) => {
  if (error) throw error;
  return data;
};
const contasExemplo = async () =>
  ok(await db.auth.admin.listUsers({ perPage: 1000 })).users.filter((u) => u.email?.endsWith("@exemplo.invalid"));

const FICHEIRO = "exemplos/documento-de-exemplo.pdf";
if (process.argv.includes("--apagar")) {
  ok(await db.from("eventos_esj").delete().like("slug", "exemplo-%"));
  ok(await db.from("docencia_materiais").delete().eq("autor", "Docente Exemplo"));
  ok(await db.from("biblioteca_cientifica").delete().like("slug", "exemplo-%"));
  ok(await db.storage.from("esj-media").remove([FICHEIRO]));
  ok(await db.from("docencia_cadeiras").delete().like("docente_email", "%@exemplo.invalid"));
  // O docente fica para o fim: as notas apontam para ele e só saem com os estudantes
  const contas = (await contasExemplo()).sort((a, b) => (a.app_metadata.esj_role === "docente") - (b.app_metadata.esj_role === "docente"));
  for (const u of contas) ok(await db.auth.admin.deleteUser(u.id)); // notas e pedidos saem em cascata
  ok(await db.from("situacao_estudante").delete().eq("observacao", "Registo de exemplo"));
  ok(await db.from("exame_salas").delete().like("protocolo", "EX-%"));
  // Só as linhas da turma criadas ao aprovar uma candidatura de exemplo; a turma original não tem protocolo
  ok(await db.from("turma_estudantes").delete().like("candidatura_protocolo", "EX-%"));
  ok(await db.from("inscricoes").delete().like("protocolo", "EX-%")); // a pauta de admissão só perde a ligação
  console.log("Dados de exemplo apagados");
  process.exit(0);
}
if (process.argv.includes("--senha")) {
  const password = process.env.SENHA ?? "";
  assert(password.length >= 8, "Indique SENHA com 8 caracteres ou mais");
  // O docente fica sem palavra-passe: tem cadeiras reais atribuídas e poderia lançar notas
  const contas = (await contasExemplo()).filter((u) => u.app_metadata.esj_role === "estudante");
  for (const u of contas) ok(await db.auth.admin.updateUserById(u.id, { password }));
  console.log(`Palavra-passe definida em ${contas.length} contas de exemplo`);
  process.exit(0);
}

// Candidatos inventados de 2027: aparecem em Candidaturas e na pauta pública de exames (/exames)
async function candidaturas2027() {
  const proprios = ["Amélia Rosa", "Benjamim José", "Célia Marta", "Daniel Armando", "Elisa Maria", "Fernando Luís", "Graça Isabel", "Hélder António", "Ivone Carla", "Júlio César", "Lídia Fátima", "Mário Alberto", "Nádia Sofia", "Orlando Paulo", "Paulina Ester", "Ricardo Manuel", "Sónia Alice", "Tomás Jorge", "Vânia Lúcia", "Xavier Pedro", "Zita Helena", "Arnaldo Filipe", "Berta Joana", "Cremildo João", "Delfina Ana", "Edson Carlos", "Felismina Rita", "Gerson Miguel", "Hortência Luísa", "Isac Domingos"];
  const apelidos = ["Macuácua", "Sitoe", "Mondlane", "Chissano", "Nhantumbo", "Cossa", "Matsinhe", "Tembe", "Mabunda", "Zandamela", "Langa", "Bila", "Guambe", "Massinga", "Cuna"];
  const linhas = proprios.map((nome, i) => ({
    protocolo: `EX-2027-${String(i + 1).padStart(3, "0")}`,
    nome: `${nome} ${apelidos[i % apelidos.length]}`,
    email: `candidato2027-${i + 1}@exemplo.invalid`,
    curso: "Licenciatura em Jornalismo",
    turno: i % 2 ? "Pós-laboral" : "Diurno",
    nivel: "Licenciatura",
    delegacao: "Maputo (Sede)",
    ano_lectivo: "2027",
  }));
  ok(await db.from("inscricoes").upsert(linhas, { onConflict: "protocolo" }));
  ok(await db.from("exame_salas").upsert(linhas.map((c, i) => ({
    protocolo: c.protocolo, ano_lectivo: c.ano_lectivo, nome: c.nome, curso: c.curso, regime: c.turno,
    escola: "Escola Superior de Jornalismo (exemplo)", juri: `Júri ${1 + (i % 2)}`, sala: `Sala ${1 + (i % 2)}`,
  }))));
  console.log(`${linhas.length} candidaturas de 2027`);
}
await candidaturas2027();
if (process.argv.includes("--2027")) process.exit(0);

const { getCurriculoPorCurso } = jiti(process.cwd() + "/")("./lib/curriculo.ts");
const CURSOS = {
  jornalismo: "Jornalismo",
  "publicidade-e-marketing": "Publicidade e Marketing",
  "relacoes-publicas": "Relações Públicas",
  "biblioteconomia-e-documentacao": "Biblioteconomia e Documentação",
};
const TIPOS = ["frequencia", "semestral", "exame_final", "admissao"];
const overrides = ok(await db.from("cadeiras_overrides").select("*"));
const codigo = (curso, c) => overrides.find((o) => o.curso === curso && o.codigo === c)?.codigo_novo || c;

const alunos = ok(await db.from("turma_estudantes").select("*").eq("curso", "jornalismo").is("candidatura_protocolo", null).order("numero_estudante"))
  .map((t, i) => ({ n: i, numero: t.numero_estudante, nome: t.nome, curso: t.curso, regime: t.regime, ano: t.ano }));
assert(alunos.length, "A turma de Jornalismo está vazia: correr supabase/turma-estudantes.sql");

const existentes = new Map((await contasExemplo()).map((u) => [u.email, u.id]));
const conta = async (email, app_metadata, user_metadata) =>
  existentes.get(email) ??
  // Sem palavra-passe: quem a define é a secretaria (ou --senha)
  ok(await db.auth.admin.createUser({ email, email_confirm: true, app_metadata, user_metadata })).user.id;

const notas = [];
for (const a of alunos) {
  const id = await conta(
    `${a.numero.toLowerCase()}@exemplo.invalid`,
    { esj_role: "estudante", esj_numero_estudante: a.numero, esj_criada: true },
    { role: "estudante", full_name: a.nome, numero_estudante: a.numero, curso: a.curso }
  );
  const cadeiras = getCurriculoPorCurso(a.curso, a.regime).filter((c) => c.ano === a.ano);
  // Nível diferente por estudante, para haver aprovados e reprovados
  const base = [7, 9, 12, 14, 17][a.n % 5];
  cadeiras.forEach((c, i) => {
    const [teste1, teste2, trabalho, exame] = [0, 1, 2, 3].map((k) => base + ((a.n + i + k) % 3) - 1);
    const media = Math.round(((teste1 * 0.3 + teste2 * 0.3 + trabalho * 0.4 + exame) / 2) * 10) / 10;
    notas.push({
      estudante_id: id, numero_estudante: a.numero, nome_estudante: a.nome, curso: a.curso, regime: a.regime,
      cadeira_codigo: codigo(a.curso, c.codigo), cadeira_nome: c.nome, ano: c.ano, semestre: c.semestre,
      teste1, teste2, trabalho, exame_normal: exame, media_final: media,
      resultado: media >= 10 ? "Aprovado" : "Reprovado",
      tipo_pauta: TIPOS[i % TIPOS.length],
      publicado: i % 5 !== 4, // Ficam algumas por aprovar pelo Director Pedagógico
      docente_nome: "Docente de exemplo",
    });
  });
}
ok(await db.from("estudantes_notas").upsert(notas, { onConflict: "estudante_id,curso,cadeira_codigo" }));

const devedor = alunos.find((a) => a.regime === "pos-laboral");
const emDia = alunos.filter((a) => a.regime === "pos-laboral")[1];
ok(await db.from("situacao_estudante").upsert(
  [[devedor, false], [emDia, true]].map(([a, regularizado]) => ({
    numero_estudante: a.numero, nome: a.nome, curso: a.curso, regime: a.regime,
    regularizado, matricula_estado: "activo", observacao: "Registo de exemplo",
  })),
  { onConflict: "numero_estudante" }
));

// Cada linha da pauta de admissão de Jornalismo passa a ter a sua candidatura
const admissao = ok(await db.from("pauta_admissao").select("id, apelido, nome, regime").eq("ano_lectivo", "2026").eq("curso", "Jornalismo").order("apelido").order("nome").order("id"));
const candidatos = admissao.map((p, i) => ({
  protocolo: `EX-2026-${String(i + 1).padStart(3, "0")}`,
  nome: `${p.nome} ${p.apelido}`,
  email: `candidato${String(i + 1).padStart(3, "0")}@exemplo.invalid`,
  curso: "Licenciatura em Jornalismo",
  turno: p.regime,
  nivel: "Licenciatura",
  delegacao: "Maputo (Sede)",
  ano_lectivo: "2026",
}));
ok(await db.from("inscricoes").upsert(candidatos, { onConflict: "protocolo" }));
for (const [i, p] of admissao.entries())
  ok(await db.from("pauta_admissao").update({ candidatura_protocolo: candidatos[i].protocolo }).eq("id", p.id));
ok(await db.from("exame_salas").upsert(
  candidatos.map((c, i) => ({
    protocolo: c.protocolo, ano_lectivo: c.ano_lectivo, nome: c.nome, curso: c.curso, regime: c.turno,
    escola: "Escola de exemplo", juri: `Júri ${1 + Math.floor(i / 52)}`, sala: `Sala ${1 + Math.floor(i / 26)}`,
  }))
));

const emailDocente = "docente@exemplo.invalid";
const docente = await conta(emailDocente, { esj_role: "docente", esj_criada: true }, { role: "docente", full_name: "Docente Exemplo" });
const atribuidas = getCurriculoPorCurso("jornalismo", "diurno").filter((c) => c.ano === 1).slice(0, 4);
ok(await db.from("docencia_cadeiras").delete().eq("docente_id", docente));
ok(await db.from("docencia_cadeiras").insert(atribuidas.map((c) => ({
  docente_id: docente, docente_email: emailDocente, curso: "jornalismo",
  cadeira_codigo: codigo("jornalismo", c.codigo), cadeira_nome: c.nome, ano: c.ano, semestre: c.semestre,
}))));

// Materiais e biblioteca: um exemplo por curso, todos com o mesmo PDF de uma página
const pdf = await PDFDocument.create();
pdf.addPage([595, 842]).drawText("Documento de exemplo da ESJ", { x: 60, y: 760, size: 18, font: await pdf.embedFont(StandardFonts.Helvetica) });
ok(await db.storage.from("esj-media").upload(FICHEIRO, await pdf.save(), { contentType: "application/pdf", upsert: true }));
const ficheiro = db.storage.from("esj-media").getPublicUrl(FICHEIRO).data.publicUrl;
const slug = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

ok(await db.from("docencia_materiais").delete().eq("autor", "Docente Exemplo"));
ok(await db.from("docencia_materiais").insert(Object.keys(CURSOS).map((curso) => {
  const cadeira = getCurriculoPorCurso(curso, "diurno")[0].nome;
  return { curso, cadeira, cadeira_slug: slug(cadeira), tipo: "outro", titulo: `Exemplo de apontamentos de ${cadeira}`, ficheiro, autor: "Docente Exemplo", autor_id: docente };
})));
ok(await db.from("biblioteca_cientifica").upsert(Object.entries({ JJ: "Jornalismo", PM: "Publicidade e Marketing", RP: "Relações Públicas", BD: "Biblioteconomia e Documentação" }).map(([curso, nome], i) => ({
  slug: `exemplo-${curso.toLowerCase()}`, titulo: `Exemplo de monografia em ${nome}`, curso, tipo: "monografia", ano: 2026,
  autores: ["Estudante de exemplo"], tutor: "Docente Exemplo", resumo: "Registo de exemplo", ficheiro,
})), { onConflict: "slug" }));

console.log(`1 docente com ${atribuidas.length} cadeiras, ${alunos.length} estudantes, ${notas.length} notas, ${candidatos.length} candidaturas`);
