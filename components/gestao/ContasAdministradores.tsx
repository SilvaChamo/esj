"use client";

import EntrarComo from "@/components/gestao/EntrarComo";
import { type FormEvent, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { separarNome } from "@/lib/admissao";
import Select from "@/components/Select";
import CampoSenha from "@/components/CampoSenha";

type ContaAdministrador = {
  id: string;
  email: string | null;
  nome: string | null;
  createdAt: string;
  souEu?: boolean;
  director?: boolean;
};

/** Mesma regra de separarNome (lib/admissao.ts) em toda a parte — só maiusculiza o apelido para exibição aqui. */
function formatarNome(nomeCompleto: string): { apelidoUpper: string; primeiroNome: string } {
  const { apelido, nome } = separarNome(nomeCompleto);
  return { apelidoUpper: apelido.toUpperCase(), primeiroNome: nome };
}

async function pedir<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Não foi possível completar o pedido.");
  return json as T;
}

const NIVEIS_CONTA = { direccao: "Direcção", secretaria: "Secretaria" };

const eliminarConta = (id: string) =>
  pedir(`/api/administradores-contas?id=${encodeURIComponent(id)}`, { method: "DELETE" });

export default function ContasAdministradores({ area }: { area?: keyof typeof NIVEIS_CONTA }) {
  const nivel = area ? NIVEIS_CONTA[area] : null;
  const [contas, setContas] = useState<ContaAdministrador[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroConfig, setErroConfig] = useState(false);

  // Seleção em lote (Checkboxes)
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());

  // Toast flutuante simples que desaparece sozinho
  const [toastMessage, setToastMessage] = useState<{ texto: string; tipo: "sucesso" | "erro" } | null>(null);

  // Modais
  const [modalCriarAberto, setModalCriarAberto] = useState(false);
  const [contaEditando, setContaEditando] = useState<ContaAdministrador | null>(null);
  const [contaEliminando, setContaEliminando] = useState<ContaAdministrador | null>(null);
  const [confirmarEliminarLote, setConfirmarEliminarLote] = useState(false);

  const [editPapel, setEditPapel] = useState("administrador");

  // Formulário de criação
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [processando, setProcessando] = useState(false);
  const [director, setDirector] = useState(false);
  const [podeDarCargo, setPodeDarCargo] = useState(false);

  // Formulário de edição
  const [editNome, setEditNome] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPassword, setEditPassword] = useState("");

  const mostrarToast = (texto: string, tipo: "sucesso" | "erro" = "sucesso") => {
    setToastMessage({ texto, tipo });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const carregar = () => {
    setCarregando(true);
    setErroConfig(false);
    pedir<{ administradores: ContaAdministrador[]; podeDarCargo: boolean }>(`/api/administradores-contas${area ? `?area=${area}` : ""}`)
      .then((r) => {
        setPodeDarCargo(r.podeDarCargo);
        // Ordem alfabética (A → Z) pelo nome — igual em todas as listas do painel.
        setContas(
          [...r.administradores].sort((a, b) =>
            (a.nome || a.email || "").localeCompare(b.nome || b.email || "", "pt")
          )
        );
      })
      .catch((err) => {
        setContas([]);
        if (String(err.message).includes("serviço")) setErroConfig(true);
        else mostrarToast(err.message, "erro");
      })
      .finally(() => setCarregando(false));
  };

  useEffect(carregar, []);

  // Checkboxes — a própria conta nunca entra na seleção (não se pode auto-eliminar).
  const seleccionaveis = contas.filter((c) => !c.souEu);
  const todosSelecionados =
    seleccionaveis.length > 0 && seleccionaveis.every((c) => selecionados.has(c.id));

  const toggleSelecionarTodos = () => {
    if (todosSelecionados) {
      setSelecionados(new Set());
    } else {
      setSelecionados(new Set(seleccionaveis.map((c) => c.id)));
    }
  };

  const toggleSelecionar = (id: string) => {
    setSelecionados((prev) => {
      const proximo = new Set(prev);
      if (proximo.has(id)) proximo.delete(id);
      else proximo.add(id);
      return proximo;
    });
  };

  const abrirModalCriar = () => {
    setNome("");
    setEmail("");
    setPassword("");
    setDirector(false);
    setModalCriarAberto(true);
  };

  const criar = async (e: FormEvent) => {
    e.preventDefault();
    setProcessando(true);
    try {
      const r = await pedir<{ actualizado?: boolean }>("/api/administradores-contas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, email, password, director, area }),
      });
      setModalCriarAberto(false);
      mostrarToast(
        r.actualizado
          ? "Este correio já tinha conta — foi-lhe atribuído o papel de administrador (a palavra-passe existente não foi alterada)."
          : nivel ? `Conta da ${nivel} criada` : "Conta de administrador criada."
      );
      carregar();
    } catch (err) {
      mostrarToast(err instanceof Error ? err.message : "Não foi possível criar a conta.", "erro");
    } finally {
      setProcessando(false);
    }
  };

  const abrirEditarModal = (conta: ContaAdministrador) => {
    setContaEditando(conta);
    setEditNome(conta.nome || "");
    setEditEmail(conta.email || "");
    setEditPassword("");
    setEditPapel(conta.director ? "director" : area ?? "administrador");
  };

  const submeterEditar = async (e: FormEvent) => {
    e.preventDefault();
    if (!contaEditando) return;
    setProcessando(true);
    try {
      await pedir("/api/administradores-contas", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: contaEditando.id,
          nome: editNome,
          email: editEmail,
          password: editPassword.trim() || undefined,
          papel: podeDarCargo && !contaEditando.souEu ? editPapel : undefined,
        }),
      });
      mostrarToast(`Conta de ${editNome || editEmail} atualizada.`);
      setContaEditando(null);
      carregar();
    } catch (err) {
      mostrarToast(err instanceof Error ? err.message : "Não foi possível atualizar a conta.", "erro");
    } finally {
      setProcessando(false);
    }
  };

  const submeterEliminarUnico = async () => {
    if (!contaEliminando) return;
    setProcessando(true);
    try {
      await eliminarConta(contaEliminando.id);
      mostrarToast(`Conta de ${contaEliminando.nome || contaEliminando.email} eliminada.`);
      setContaEliminando(null);
      setSelecionados((prev) => {
        const p = new Set(prev);
        p.delete(contaEliminando.id);
        return p;
      });
      carregar();
    } catch (err) {
      mostrarToast(err instanceof Error ? err.message : "Não foi possível eliminar.", "erro");
    } finally {
      setProcessando(false);
    }
  };

  const submeterEliminarLote = async () => {
    if (selecionados.size === 0) return;
    setProcessando(true);
    try {
      // Uma de cada vez: a rota recebe um só id
      for (const id of Array.from(selecionados)) await eliminarConta(id);
      mostrarToast(`Contas eliminadas: ${selecionados.size}`);
      setConfirmarEliminarLote(false);
      setSelecionados(new Set());
      carregar();
    } catch (err) {
      mostrarToast(err instanceof Error ? err.message : "Erro ao eliminar selecionados.", "erro");
    } finally {
      setProcessando(false);
    }
  };

  return (
    <>
    <div className="space-y-4">
      {/* Botão oculto para acionamento a partir do cabeçalho do painel */}
      <button id="btn-criar-administrador-modal" type="button" onClick={abrirModalCriar} hidden />

      {erroConfig && (
        <div className="border border-amber-300 bg-amber-50 p-5 text-sm text-navy-900/80 leading-relaxed rounded-lg">
          <p className="font-bold text-navy-900">Falta configurar a chave de serviço do Supabase.</p>
          <p className="mt-2">
            Para gerir contas de administrador é preciso adicionar <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code>{" "}
            às variáveis de ambiente do servidor (não é a mesma chave pública do site). Encontra-se em
            Supabase → Project Settings → API → service_role. Depois de a adicionar (e reiniciar o servidor),
            esta página passa a funcionar.
          </p>
        </div>
      )}

      {/* Tabela de Administradores */}
      <div className="bg-white border border-navy-100 rounded-lg shadow-sm overflow-hidden">
        {/* Barra do título faz sempre parte da estrutura — ao seleccionar, só o
            lado direito troca para as acções em lote, sem inserir um novo
            bloco que empurre o resto da página. */}
        {!carregando && (
          <div className="px-4 py-2.5 border-b border-navy-100 bg-cream/40 flex items-center justify-between gap-3">
            <p className="text-xs font-bold uppercase tracking-wider text-navy-900/70">{nivel ? `Contas da ${nivel}` : "Contas de administrador"}</p>
            {selecionados.size > 0 ? (
              <div className="flex items-center gap-3 text-xs">
                <span className="text-navy-900/70 font-semibold">
                  {selecionados.size} selecionado{selecionados.size === 1 ? "" : "s"}
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmarEliminarLote(true)}
                  className="inline-flex items-center gap-1 text-crimson hover:text-[#b32d2e] font-bold"
                >
                  <Trash2 size={12} /> Eliminar
                </button>
                <button
                  type="button"
                  onClick={() => setSelecionados(new Set())}
                  className="text-navy-900/50 hover:text-navy-900 font-semibold"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button type="button" onClick={abrirModalCriar} className="inline-flex items-center gap-1.5 bg-sky hover:bg-sky/90 text-white font-bold text-xs px-3.5 !h-[34px] !min-h-0 rounded shadow-sm transition-colors whitespace-nowrap">
                <UserPlus size={14} />
                {nivel ? "Adicionar conta" : "Adicionar Administrador"}
              </button>
            )}
          </div>
        )}
        {carregando ? (
          <div className="p-8 text-center text-sm text-navy-900/60">A carregar lista de administradores…</div>
        ) : contas.length === 0 ? (
          <div className="p-8 text-center text-sm text-navy-900/60">{nivel ? `Ainda não há contas da ${nivel}` : "Ainda não há contas de administrador"}</div>
        ) : (
          <>
          {/* < lg: cartões — 1 coluna em telemóvel, 2 em tablet (md). */}
          <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-px bg-navy-100">
            {contas.map((c, idx) => {
              const { apelidoUpper, primeiroNome } = formatarNome(c.nome || c.email || "—");
              const estaSelecionado = selecionados.has(c.id);
              return (
                <div
                  key={c.id}
                  className={`p-4 space-y-2 ${
                    estaSelecionado ? "bg-sky/10" : idx % 2 === 1 ? "bg-slate-100/70" : "bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={estaSelecionado}
                        disabled={c.souEu}
                        title={c.souEu ? "Não pode eliminar a sua própria conta" : undefined}
                        onChange={() => toggleSelecionar(c.id)}
                        className="mt-1 w-3.5 h-3.5 rounded-[2px] border-navy-300 accent-sky cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-navy-900 uppercase text-sm truncate">
                          {apelidoUpper} {primeiroNome && <span className="font-normal normal-case">{primeiroNome}</span>}
                        </p>
                        <p className="font-mono text-xs text-navy-900/60 truncate">{c.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <EntrarComo id={c.id} tamanho={16} />
                      <button
                        type="button"
                        title="Editar conta"
                        onClick={() => abrirEditarModal(c)}
                        className="p-1.5 text-sky hover:bg-sky/10 rounded transition-colors"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        title={c.souEu ? "Não pode eliminar a sua própria conta" : "Eliminar Administrador"}
                        disabled={c.souEu}
                        onClick={() => setContaEliminando(c)}
                        className="p-1.5 text-crimson hover:bg-crimson/10 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                  {c.souEu ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-sky/10 text-sky border border-sky/30 rounded text-[11px] font-bold">
                      <ShieldCheck size={11} /> A sua conta
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-leaf/10 text-leaf border border-leaf/30 rounded text-[11px] font-bold">
                      <UserCheck size={11} /> Ativa
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-cream border-b-2 border-navy-100 text-navy-900/70 text-[11px] font-bold uppercase tracking-wider">
                  <th className="p-2 text-center w-7 border-r border-navy-100/60">
                    <input
                      type="checkbox"
                      checked={todosSelecionados}
                      onChange={toggleSelecionarTodos}
                      className="w-3 h-3 rounded-[2px] border-navy-300 accent-sky cursor-pointer"
                    />
                  </th>
                  <th className="col-n p-2 text-center w-10 border-r border-navy-100/60">#</th>
                  <th className="p-2.5 !px-[15px] text-left w-px whitespace-nowrap border-r border-navy-100/60">APELIDO</th>
                  <th className="p-2.5 !px-[15px] text-left w-px whitespace-nowrap border-r border-navy-100/60">NOME</th>
                  <th className="p-2.5 !px-[15px] text-left">EMAIL DE ACESSO</th>
                  <th className="p-2.5 !px-[15px] !text-right w-px">ESTADO</th>
                  <th className="p-2.5 !px-[15px] !text-right w-px">ACÇÃO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-100 text-navy-900">
                {contas.map((c, idx) => {
                  const { apelidoUpper, primeiroNome } = formatarNome(c.nome || c.email || "—");
                  const estaSelecionado = selecionados.has(c.id);

                  return (
                    <tr
                      key={c.id}
                      className={`transition-colors ${
                        estaSelecionado
                          ? "bg-sky/10"
                          : idx % 2 === 1
                          ? "bg-slate-100/70 hover:bg-sky/5"
                          : "bg-white hover:bg-sky/5"
                      }`}
                    >
                      <td className="p-2 text-center border-r border-navy-100/60">
                        <input
                          type="checkbox"
                          checked={estaSelecionado}
                          disabled={c.souEu}
                          title={c.souEu ? "Não pode eliminar a sua própria conta" : undefined}
                          onChange={() => toggleSelecionar(c.id)}
                          className="w-3 h-3 rounded-[2px] border-navy-300 accent-sky cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                        />
                      </td>

                      <td className="p-2 text-center font-mono font-bold text-navy-900 text-sm select-none border-r border-navy-100/60">
                        {idx + 1}
                      </td>

                      <td className="p-2 text-left whitespace-nowrap font-bold text-navy-900 uppercase border-r border-navy-100/60 !px-[15px] w-px">
                        {apelidoUpper}
                      </td>

                      <td className="p-2 !px-[15px] text-left whitespace-nowrap text-navy-900/80 w-px border-r border-navy-100/60">
                        {primeiroNome || "—"}
                      </td>

                      <td className="p-2 text-left font-mono text-xs text-navy-900/70 whitespace-nowrap !px-[15px]">
                        {c.email}
                      </td>

                      <td className="p-2 !px-[15px] text-right whitespace-nowrap">
                        {c.souEu ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-sky/10 text-sky border border-sky/30 rounded text-[11px] font-bold">
                            <ShieldCheck size={11} /> A sua conta
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-leaf/10 text-leaf border border-leaf/30 rounded text-[11px] font-bold">
                            <UserCheck size={11} /> Ativa
                          </span>
                        )}
                      </td>

                      <td className="p-2 !px-[15px] text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <EntrarComo id={c.id} tamanho={14} />
                          <button
                            type="button"
                            title="Editar conta"
                            onClick={() => abrirEditarModal(c)}
                            className="p-1 text-sky hover:bg-sky/10 rounded transition-colors"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            title={c.souEu ? "Não pode eliminar a sua própria conta" : "Eliminar Administrador"}
                            disabled={c.souEu}
                            onClick={() => setContaEliminando(c)}
                            className="p-1 text-crimson hover:bg-crimson/10 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
    </div>

    {/* Toast e modais ficam fora do space-y-4 — sendo "fixed", a margem
        que o space-y-4 lhes aplicaria deixava uma faixa por cobrir. */}
    {toastMessage && (
      <div
        className={`fixed bottom-6 right-6 z-[300] max-w-sm p-3.5 rounded-lg shadow-xl text-xs font-bold flex items-center gap-2.5 transition-all ${
          toastMessage.tipo === "sucesso"
            ? "bg-navy-900 text-white border border-leaf/40"
            : "bg-crimson text-white border border-white/20"
        }`}
      >
        {toastMessage.tipo === "sucesso" ? (
          <CheckCircle2 size={16} className="text-leaf shrink-0" />
        ) : (
          <AlertTriangle size={16} className="text-white shrink-0" />
        )}
        <span>{toastMessage.texto}</span>
      </div>
    )}

    {/* MODAL: Criar Nova Conta de Administrador */}
    {modalCriarAberto && (
        <div className="fixed inset-0 bg-navy-900/50 z-[180] flex items-center justify-center p-4">
          <div className="bg-white border border-navy-100 w-full max-w-md p-[15px] space-y-4 animate-scale-in">
            <div className="flex items-center justify-between border-b border-navy-100 pb-3">
              <h3 className="font-serif font-bold text-navy-900 text-base flex items-center gap-2">
                <UserPlus size={18} className="text-sky" /> {nivel ? `Criar conta da ${nivel}` : "Criar Conta de Administrador"}
              </h3>
              <button
                type="button"
                onClick={() => setModalCriarAberto(false)}
                className="text-navy-900/50 hover:text-navy-900"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={criar} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-navy-900 mb-1">Nome completo *</label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Maria João Sitoe"
                  className="w-full p-2 bg-cream/40 border border-navy-100 rounded text-xs text-navy-900 focus:outline-none focus:border-sky"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-navy-900 mb-1">Correio *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@esj.ac.mz"
                  className="w-full p-2 bg-cream/40 border border-navy-100 rounded text-xs font-mono text-navy-900 focus:outline-none focus:border-sky"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-navy-900 mb-1">Palavra-passe *</label>
                <CampoSenha
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full p-2 bg-cream/40 border border-navy-100 rounded text-xs font-mono text-navy-900 focus:outline-none focus:border-sky"
                />
              </div>

              {podeDarCargo && area === "direccao" && (
                <div>
                  <label className="block text-xs font-bold text-navy-900 mb-1">Cargo</label>
                  <Select
                    value={director ? "director" : "secretaria"}
                    onChange={(e) => setDirector(e.target.value === "director")}
                    className="w-full p-2 bg-cream/40 border border-navy-100 rounded text-xs text-navy-900 focus:outline-none focus:border-sky"
                  >
                    <option value="secretaria">Direcção</option>
                    <option value="director">Director Pedagógico</option>
                  </Select>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-navy-100">
                <button
                  type="button"
                  onClick={() => setModalCriarAberto(false)}
                  className="px-3 py-2 border border-navy-100 text-xs font-semibold rounded text-navy-900/70 hover:bg-cream"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={processando}
                  className="px-4 py-2 bg-sky hover:bg-sky/90 text-white text-xs font-bold rounded shadow-sm disabled:opacity-50"
                >
                  {processando ? "A criar…" : "Criar Conta"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Editar Conta de Administrador */}
      {contaEditando && (
        <div className="fixed inset-0 bg-navy-900/50 z-[180] flex items-center justify-center p-4">
          <div className="bg-white border border-navy-100 w-full max-w-md p-[15px] space-y-4 animate-scale-in">
            <div className="flex items-center justify-between border-b border-navy-100 pb-3">
              <h3 className="font-serif font-bold text-navy-900 text-base flex items-center gap-2">
                <Pencil size={16} className="text-sky" /> {nivel ? `Editar conta da ${nivel}` : "Editar Administrador"}
              </h3>
              <button
                type="button"
                onClick={() => setContaEditando(null)}
                className="text-navy-900/50 hover:text-navy-900"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={submeterEditar} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-navy-900 mb-1">Nome completo *</label>
                <input
                  type="text"
                  required
                  value={editNome}
                  onChange={(e) => setEditNome(e.target.value)}
                  className="w-full p-2 bg-cream/40 border border-navy-100 rounded text-xs text-navy-900 focus:outline-none focus:border-sky"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-navy-900 mb-1">Correio *</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full p-2 bg-cream/40 border border-navy-100 rounded text-xs font-mono text-navy-900 focus:outline-none focus:border-sky"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-navy-900 mb-1">Repor Palavra-passe (Opcional)</label>
                <CampoSenha
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="Preencha apenas se quiser alterar a palavra-passe"
                  className="w-full p-2 bg-cream/40 border border-navy-100 rounded text-xs font-mono text-navy-900 focus:outline-none focus:border-sky"
                />
              </div>

              {podeDarCargo && area === "direccao" && !contaEditando.souEu && (
                <div>
                  <label className="block text-xs font-bold text-navy-900 mb-1">Papel</label>
                  <Select
                    value={editPapel}
                    onChange={(e) => setEditPapel(e.target.value)}
                    className="w-full p-2 bg-cream/40 border border-navy-100 rounded text-xs text-navy-900 focus:outline-none focus:border-sky"
                  >
                    <option value="administrador">Administrador</option>
                    <option value="director">Director Pedagógico</option>
                    <option value="direccao">Direcção</option>
                    <option value="secretaria">Secretaria</option>
                    <option value="docente">Docente</option>
                  </Select>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-navy-100">
                <button
                  type="button"
                  onClick={() => setContaEditando(null)}
                  className="px-3 py-2 border border-navy-100 text-xs font-semibold rounded text-navy-900/70 hover:bg-cream"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={processando}
                  className="px-4 py-2 bg-sky hover:bg-sky/90 text-white text-xs font-bold rounded shadow-sm disabled:opacity-50"
                >
                  {processando ? "A guardar…" : "Guardar Alterações"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Eliminar Único */}
      {contaEliminando && (
        <div className="fixed inset-0 bg-navy-900/50 z-[180] flex items-center justify-center p-4">
          <div className="bg-white border border-navy-100 w-full max-w-sm p-[15px] space-y-4 animate-scale-in">
            <div className="flex items-center gap-3 text-crimson">
              <AlertTriangle size={24} />
              <h3 className="font-serif font-bold text-base text-navy-900">{nivel ? `Eliminar conta da ${nivel}` : "Eliminar Administrador"}</h3>
            </div>
            <p className="text-xs text-navy-900/80 leading-relaxed">
              Tem certeza que pretende eliminar a conta de{" "}
              <strong>{contaEliminando.nome || contaEliminando.email}</strong>? Esta ação remove o acesso ao
              painel de imediato.
            </p>
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-navy-100">
              <button
                type="button"
                onClick={() => setContaEliminando(null)}
                className="px-3 py-2 border border-navy-100 text-xs font-semibold rounded text-navy-900/70 hover:bg-cream"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={processando}
                onClick={() => void submeterEliminarUnico()}
                className="px-4 py-2 bg-crimson hover:bg-crimson/90 text-white text-xs font-bold rounded shadow-sm disabled:opacity-50"
              >
                {processando ? "A eliminar…" : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Eliminar em Lote */}
      {confirmarEliminarLote && (
        <div className="fixed inset-0 bg-navy-900/50 z-[180] flex items-center justify-center p-4">
          <div className="bg-white border border-navy-100 w-full max-w-sm p-[15px] space-y-4 animate-scale-in">
            <div className="flex items-center gap-3 text-crimson">
              <AlertTriangle size={24} />
              <h3 className="font-serif font-bold text-base text-navy-900">Eliminar em Lote</h3>
            </div>
            <p className="text-xs text-navy-900/80 leading-relaxed">
              Tem certeza que pretende eliminar as <strong>{selecionados.size} contas</strong> selecionadas?
            </p>
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-navy-100">
              <button
                type="button"
                onClick={() => setConfirmarEliminarLote(false)}
                className="px-3 py-2 border border-navy-100 text-xs font-semibold rounded text-navy-900/70 hover:bg-cream"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={processando}
                onClick={() => void submeterEliminarLote()}
                className="px-4 py-2 bg-crimson hover:bg-crimson/90 text-white text-xs font-bold rounded shadow-sm disabled:opacity-50"
              >
                {processando ? "A eliminar…" : "Eliminar Todos"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
