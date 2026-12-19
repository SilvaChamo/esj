"use client";

import { useEffect, useState } from "react";
import { gravarCache, lerCache } from "@/lib/cache-local";
import AlbumCard from "@/components/AlbumCard";
import EntradaHome from "@/components/EntradaHome";
import { listAlbunsGaleria, type AlbumGaleria } from "@/lib/galeria-albuns";

export default function GaleriaPageClient() {
  const [albuns, setAlbuns] = useState<AlbumGaleria[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const copia = lerCache<AlbumGaleria[]>("albuns");
    if (copia) {
      setAlbuns(copia);
      setLoading(false);
    }
    listAlbunsGaleria()
      .then((lista) => {
        setAlbuns(lista);
        gravarCache("albuns", lista);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:py-8">
      {loading ? (
        <p className="text-sm text-navy-900/50">A carregar os álbuns…</p>
      ) : albuns.length === 0 ? (
        <p className="text-sm text-navy-900/55">Ainda sem álbuns publicados.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-5">
          {albuns.map((album, i) => (
            <EntradaHome key={album.slug} atraso={i * 0.04}>
              <AlbumCard href={`/galeria/${album.slug}`} album={album} />
            </EntradaHome>
          ))}
        </div>
      )}
    </div>
  );
}
