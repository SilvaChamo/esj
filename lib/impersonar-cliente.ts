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
  // Tapa o painel até o da gestão chegar: os cookies voltam antes, e a página antiga mostrava-se já como administrador
  const tapa = document.createElement("div");
  tapa.setAttribute("role", "status");
  tapa.textContent = "A voltar ao painel de gestão…";
  tapa.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:#f7f7f5;color:#0b1b3a;font-size:14px;font-weight:700";
  document.body.appendChild(tapa);
  // Se o navegador repuser esta página com «recuar», a tapa sai
  window.addEventListener("pageshow", (e) => e.persisted && tapa.remove(), { once: true });
  // Navegação directa: o servidor repõe a sessão e redirecciona no mesmo pedido, sem esperar por uma resposta antes
  window.location.href = "/api/impersonar";
  return true;
}
