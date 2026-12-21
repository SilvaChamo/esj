/** Menos de 100 KB sem perder qualidade: só encolhe as dimensões (o espaço na pauta é 224 × 144; aqui guarda-se até 3× isso), mantém o tipo e a transparência */
export async function reduzirImagem(origem: string, tipo: string): Promise<string | null> {
  const img = new Image();
  img.src = origem;
  try {
    await img.decode();
  } catch {
    return null;
  }
  const saida = tipo === "image/jpeg" ? "image/jpeg" : "image/png";
  let escala = Math.min(1, 672 / img.naturalWidth, 432 / img.naturalHeight);
  for (;;) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * escala));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * escala));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const resultado = canvas.toDataURL(saida, 0.92);
    if (resultado.length <= 130_000 || canvas.width <= 80) return resultado;
    escala *= 0.85;
  }
}
