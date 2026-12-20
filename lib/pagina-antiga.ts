/**
 * O código mudou com a página aberta (publicação nova ou servidor de teste a recompilar) e os
 * ficheiros antigos já não existem: recarrega a página. No máximo uma vez em 15 s, para nunca ficar em ciclo.
 */
export function recarregarSeAntiga(error: Error) {
  if (error.name !== "ChunkLoadError" && !/Loading (CSS )?chunk|reading 'call'|dynamically imported module/i.test(error.message)) return;
  if (Date.now() - Number(sessionStorage.getItem("esj-recarregou") || 0) < 15000) return;
  sessionStorage.setItem("esj-recarregou", String(Date.now()));
  window.location.reload();
}
