"use client";

import ImageSelector from "@/components/gestao/ImageSelector";
import { uploadMedia } from "@/lib/cms";
import { prepareImage } from "@/lib/client-image";

export type ChosenImage = {
  /** Endereço para mostrar já (foto da galeria, ou pré-visualização local enquanto a foto segue para a biblioteca). */
  url: string;
  /** Presente quando a foto veio do computador: resolve com o endereço final na biblioteca. */
  uploading?: Promise<string>;
};

/** Envia a foto (já reduzida) para a biblioteca; devolve o endereço público. */
export async function uploadToLibrary(original: File, _newsTitle = "") {
  return uploadMedia(await prepareImage(original), "galeria");
}

/** Escolher uma foto: do computador ou da galeria do sítio, com a janela de fotos da gestão. */
export default function ImageChooser({
  title = "Imagem",
  onChoose,
  onClose,
}: {
  title?: string;
  newsTitle?: string;
  target?: "featured" | "editor";
  onBeforeLeave?: () => void;
  onChoose: (img: ChosenImage) => void;
  onClose: () => void;
}) {
  return <ImageSelector titulo={title} onClose={onClose} onSelect={(url) => onChoose({ url })} />;
}
