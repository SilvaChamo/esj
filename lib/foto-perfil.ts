import { comprimirImagemUpload } from "@/lib/comprimir-imagem";

/** A foto escolhida, comprimida e pronta a enviar ao servidor. */
export async function fotoParaEnvio(ficheiro: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(ficheiro.type)) throw new Error("Escolha uma imagem JPG, PNG ou WEBP.");
  const pequena = await comprimirImagemUpload(ficheiro, 200 * 1024);
  if (pequena.size > 600 * 1024) throw new Error("A imagem é demasiado grande.");
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result));
    leitor.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    leitor.readAsDataURL(pequena);
  });
}
