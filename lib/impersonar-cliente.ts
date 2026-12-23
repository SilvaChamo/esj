import { clearPerfilActual } from "@/lib/auth-perfil";

/** E-mail da conta em que o super admin está, ou vazio */
export function aVerComo() {
  if (typeof document === "undefined") return "";
  const m = document.cookie.match(/(?:^|; )esj-a-ver=([^;]*)/);
  return m ? decodeURIComponent(m[1]) : "";
}

/** «Sair» enquanto está como outra conta volta à do super admin, sem terminar a sessão da pessoa */
export async function voltarSeImpersonar() {
  if (!aVerComo()) return false;
  clearPerfilActual();
  // Tapa o painel até o da gestão chegar: os cookies voltam antes, e a página antiga mostrava-se já como administrador.
  // A tapa mantém a moldura do painel (barra lateral e cabeçalho, vazios); o aviso fica na zona do conteúdo
  const barra = document.querySelector("aside");
  const topo = document.querySelector(".painel header, main header");
  const azul = barra ? getComputedStyle(barra).backgroundColor : "#0c1d3b";
  const esquerda = Math.max(0, barra?.getBoundingClientRect().right ?? 0);
  const alto = topo?.getBoundingClientRect().height ?? 64;
  const tapa = document.createElement("div");
  tapa.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#f7f7f5";
  const parte = (css: string) => {
    const d = document.createElement("div");
    d.style.cssText = "position:absolute;" + css;
    return tapa.appendChild(d);
  };
  parte(`top:0;bottom:0;left:0;width:${esquerda}px;background:${azul}`);
  parte(`top:0;right:0;left:${esquerda}px;height:${alto}px;background:${azul}`);
  const aviso = parte(`left:${esquerda}px;right:0;top:${alto}px;bottom:0;display:flex;align-items:center;justify-content:center;color:#0b1b3a;font-size:14px;font-weight:700`);
  aviso.setAttribute("role", "status");
  aviso.textContent = "A voltar ao painel de gestão…";
  document.body.appendChild(tapa);
  // Se o navegador repuser esta página com «recuar», a tapa sai
  window.addEventListener("pageshow", (e) => e.persisted && tapa.remove(), { once: true });
  // Navegação directa: o servidor repõe a sessão e redirecciona no mesmo pedido, sem esperar por uma resposta antes
  window.location.href = "/api/impersonar";
  return true;
}
