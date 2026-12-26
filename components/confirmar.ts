/**
 * Popup do site em vez do window.confirm / window.alert. Com `sim` pergunta (Cancelar ou sim);
 * sem ele só avisa. `nao` e `cor` mudam os botões. O <dialog> do navegador já trata o foco e a tecla Esc.
 */
export function confirmar(titulo: string, texto: string, sim?: string, nao = "Cancelar", cor = "bg-crimson hover:bg-navy-900"): Promise<boolean> {
  return new Promise((resolve) => {
    const criar = <T extends keyof HTMLElementTagNameMap>(tag: T, className: string, textContent = "") =>
      Object.assign(document.createElement(tag), { className, textContent });
    const janela = criar("dialog", "w-[calc(100%-2rem)] max-w-sm rounded-lg border border-navy-100 bg-white p-5 shadow-lg backdrop:bg-navy-900/40");
    const botoes = criar("div", "mt-5 flex justify-end gap-3");
    const botao = (rotulo: string, valor: string, cores: string) => {
      const b = criar("button", `rounded px-4 py-2.5 text-xs font-bold ${cores}`, rotulo);
      b.onclick = () => janela.close(valor);
      botoes.append(b);
    };
    if (sim) botao(nao, "", "border border-navy-100 text-navy-900 hover:bg-cream");
    botao(sim ?? "OK", "sim", `text-white ${cor}`);
    janela.append(criar("h3", "font-serif font-bold leading-tight text-navy-900", titulo), criar("p", "mt-2 text-xs leading-relaxed text-navy-900/70", texto), botoes);
    janela.onclose = () => {
      janela.remove();
      resolve(janela.returnValue === "sim");
    };
    document.body.append(janela);
    janela.showModal();
  });
}
