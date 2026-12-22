import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

const MAXIMO = 600 * 1024;

/** Lê um «data:image/…;base64,…»; só JPG, PNG ou WEBP até 600 KB, conferidos pelos primeiros bytes. */
export function lerFoto(dados: unknown): { bytes: Buffer; tipo: string; ext: string } | null {
  const m = typeof dados === "string" ? /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dados) : null;
  if (!m) return null;
  const bytes = Buffer.from(m[2], "base64");
  const ok =
    m[1] === "jpeg" ? bytes[0] === 0xff && bytes[1] === 0xd8
    : m[1] === "png" ? bytes.subarray(1, 4).toString() === "PNG"
    : bytes.subarray(8, 12).toString() === "WEBP";
  return ok && bytes.length <= MAXIMO ? { bytes, tipo: `image/${m[1]}`, ext: m[1] === "jpeg" ? "jpg" : m[1] } : null;
}

/** Grava a foto e devolve o endereço público. */
export async function gravarFoto(admin: SupabaseClient<any, any, any>, foto: NonNullable<ReturnType<typeof lerFoto>>) {
  const caminho = `avatares/${randomUUID()}.${foto.ext}`;
  const balde = admin.storage.from("esj-media");
  const { error } = await balde.upload(caminho, foto.bytes, { contentType: foto.tipo });
  if (error) throw error;
  return balde.getPublicUrl(caminho).data.publicUrl;
}
