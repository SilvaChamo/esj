"use client";

import { Children, Fragment, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent, type ReactElement, type ReactNode, type SelectHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";

type Opcao = { valor: string; nome: string; desactivada: boolean; grupo?: string };

/** Lê as `<option>` que vêm como filhos (também dentro de fragmentos e de listas) */
function opcoesDe(filhos: ReactNode, saida: Opcao[] = [], grupo?: string): Opcao[] {
  Children.forEach(filhos, (f) => {
    if (!isValidElement(f)) return;
    const el = f as ReactElement<{ value?: string | number; label?: string; disabled?: boolean; children?: ReactNode }>;
    if (el.type === Fragment) return void opcoesDe(el.props.children, saida, grupo);
    if (el.type === "optgroup") return void opcoesDe(el.props.children, saida, el.props.label);
    if (el.type !== "option") return;
    const nome = Children.toArray(el.props.children).join("");
    saida.push({ valor: String(el.props.value ?? nome), nome, desactivada: Boolean(el.props.disabled), grupo });
  });
  return saida;
}

/**
 * Substitui o `<select>` do navegador: a caixa mantém as classes (e o tamanho) do select antigo,
 * e a lista abre no desenho do site (fundo branco, sem arredondamento nem sombra, 15px de margem, vermelho ao passar o rato).
 * Um `<select>` escondido continua a levar o nome, o valor e a validação «required» dos formulários.
 */
export default function Select({ children, className = "", value, defaultValue, onChange, disabled, required, name, id, style, title, ...resto }: SelectHTMLAttributes<HTMLSelectElement>) {
  const opcoes = opcoesDe(children);
  const [interno, setInterno] = useState(String(defaultValue ?? opcoes[0]?.valor ?? ""));
  const actual = value !== undefined ? String(value) : interno;
  const [aberto, setAberto] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number; width: number; maxH: number } | null>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const escondido = useRef<HTMLSelectElement>(null);
  const idLista = useId();
  const escolhida = opcoes.find((o) => o.valor === actual);

  const medir = () => {
    const r = botao.current?.getBoundingClientRect();
    if (!r) return;
    const abaixo = window.innerHeight - r.bottom - 8;
    const acima = r.top - 8;
    const maxH = Math.max(120, Math.min(280, abaixo >= 160 || abaixo >= acima ? abaixo : acima));
    const emCima = !(abaixo >= 160 || abaixo >= acima);
    setPos({ left: r.left, width: r.width, maxH, top: emCima ? r.top - 4 - Math.min(maxH, opcoes.length * 32 + 20) : r.bottom + 4 });
  };

  useLayoutEffect(() => {
    if (aberto) medir();
  }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps

  // A lista fica numa só linha por opção, por isso pode ser mais larga que o campo: encosta-a ao ecrã se passar da margem direita
  useLayoutEffect(() => {
    const el = lista.current;
    if (!pos || !el) return;
    const r = el.getBoundingClientRect();
    if (r.right > window.innerWidth - 8) el.style.left = `${Math.max(8, window.innerWidth - 8 - r.width)}px`;
  }, [pos]);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (!botao.current?.contains(e.target as Node) && !lista.current?.contains(e.target as Node)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && (setAberto(false), botao.current?.focus());
    const fecha = (e: Event) => !lista.current?.contains(e.target as Node) && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    window.addEventListener("scroll", fecha, true);
    window.addEventListener("resize", fecha);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", tecla);
      window.removeEventListener("scroll", fecha, true);
      window.removeEventListener("resize", fecha);
    };
  }, [aberto]);

  const escolher = (valor: string) => {
    setAberto(false);
    botao.current?.focus();
    if (valor === actual) return;
    if (value === undefined) setInterno(valor);
    if (escondido.current) escondido.current.value = valor;
    // Quem usa só lê `e.target.value` / `e.currentTarget.value`
    const alvo = { value: valor, name: name ?? "", id: id ?? "" };
    onChange?.({ target: alvo, currentTarget: alvo } as unknown as ChangeEvent<HTMLSelectElement>);
  };

  const mover = (passo: number) => {
    const livres = opcoes.filter((o) => !o.desactivada);
    const i = livres.findIndex((o) => o.valor === actual);
    const seguinte = livres[Math.min(livres.length - 1, Math.max(0, i + passo))];
    if (seguinte) escolher(seguinte.valor);
  };

  return (
    <>
      <button
        ref={botao}
        type="button"
        id={id}
        title={title}
        disabled={disabled}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-controls={aberto ? idLista : undefined}
        aria-label={resto["aria-label"]}
        onClick={() => setAberto((a) => !a)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (aberto) mover(e.key === "ArrowDown" ? 1 : -1);
            else setAberto(true);
          }
        }}
        style={style}
        className={`${className} relative block !appearance-none text-left !pr-10 disabled:cursor-not-allowed`}
      >
        <span className="block truncate">
          {escolhida?.nome === "Biblioteconomia e Documentação" ? (
            // no telemóvel o nome completo não cabe numa linha
            <>
              <span className="sm:hidden">Biblioteconomia</span>
              <span className="hidden sm:inline">{escolhida.nome}</span>
            </>
          ) : (
            escolhida?.nome || "\u00a0"
          )}
        </span>
        <ChevronDown size={16} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-navy-900/60" />
      </button>
      {/* Mantém o nome, o valor e a validação dos formulários */}
      <select
        ref={escondido}
        name={name}
        required={required}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden
        value={actual}
        onChange={() => {}}
        className="pointer-events-none absolute h-px w-px opacity-0"
      >
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor} disabled={o.desactivada}>
            {o.nome}
          </option>
        ))}
      </select>
      {aberto &&
        pos &&
        createPortal(
          <div
            ref={lista}
            id={idLista}
            role="listbox"
            style={{ position: "fixed", left: pos.left, top: pos.top, width: "max-content", minWidth: pos.width, maxWidth: "calc(100vw - 16px)", maxHeight: pos.maxH }}
            className="z-[500] overflow-y-auto border border-navy-100 bg-white px-[15px] py-[10px] text-left font-normal shadow-lg"
          >
            {opcoes.map((o, i) => (
              <Fragment key={o.valor}>
              {/* Nome do grupo (optgroup), para as opções não se misturarem */}
              {o.grupo && o.grupo !== opcoes[i - 1]?.grupo && (
                <div role="presentation" className="whitespace-nowrap pb-1 pt-2 text-xs font-bold uppercase text-navy-900/50">{o.grupo}</div>
              )}
              <button
                type="button"
                role="option"
                aria-selected={o.valor === actual}
                disabled={o.desactivada}
                onClick={() => escolher(o.valor)}
                className={`block w-full whitespace-nowrap py-1 text-left text-xs normal-case tracking-normal hover:text-crimson disabled:cursor-not-allowed disabled:opacity-40 ${o.valor === actual ? "font-bold text-crimson" : "text-navy-900"}`}
              >
                {o.nome || "\u00a0"}
              </button>
              </Fragment>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
