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
  // Navegação directa: o servidor repõe a sessão e redirecciona no mesmo pedido, sem esperar por uma resposta antes
  window.location.href = "/api/impersonar";
  return true;
}
