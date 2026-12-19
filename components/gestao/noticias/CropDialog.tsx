'use client';

import { useRef, useState } from 'react';
import Cropper from 'react-cropper';
import 'cropperjs/dist/cropper.css';
import { Check, Moon, Sun, X } from 'lucide-react';
import type { CropRect } from '@/lib/client-image';

const RATIOS: { label: string; value: number }[] = [
  { label: 'Livre', value: NaN },
  { label: '16:9', value: 16 / 9 },
  { label: '4:3', value: 4 / 3 },
  { label: '1:1', value: 1 },
];

/** Janela de recorte, igual em todo o painel (texto da notícia, galeria, imagem de destaque). Devolve a área escolhida em píxeis da foto original. */
export default function CropDialog({ src, initial, onConfirm, onClose }: { src: string; /** Área do recorte anterior, para continuar de onde ficou. */ initial?: CropRect | null; onConfirm: (rect: CropRect) => void; onClose: () => void }) {
  const cropperRef = useRef<HTMLImageElement & { cropper?: any }>(null);
  const [ratio, setRatio] = useState(NaN);
  const [light, setLight] = useState(initial?.light ?? 0);
  const touched = useRef(!!initial);

  const confirm = () => {
    const cropper = cropperRef.current?.cropper;
    let d = cropper?.getData(true);
    if (light && !touched.current) {
      const whole = cropper?.getImageData();
      if (whole) d = { x: 0, y: 0, width: whole.naturalWidth, height: whole.naturalHeight };
    }
    if (!d || d.width < 1 || d.height < 1) return;
    onConfirm({ x: d.x, y: d.y, width: d.width, height: d.height, light });
  };

  return (
    <div className="fixed inset-0 z-[400] flex flex-col bg-[#1d2327]" role="dialog" aria-modal="true" aria-label="Editar foto">
      <div className="flex shrink-0 items-center justify-between border-b border-[#3c434a] p-4">
        <h2 className="text-[16px] font-semibold text-white">Editar foto</h2>
        <button type="button" onClick={onClose} className="rounded-full p-2 transition-colors hover:bg-[#2c3338]" aria-label="Fechar"><X className="h-5 w-5 text-gray-400" /></button>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[#3c434a] bg-[#2c3338] p-3">
        {RATIOS.map((r) => {
          const on = Number.isNaN(r.value) ? Number.isNaN(ratio) : ratio === r.value;
          return (
            <button
              key={r.label}
              type="button"
              onClick={() => { touched.current = true; setRatio(r.value); cropperRef.current?.cropper?.setAspectRatio(r.value); }}
              className={`rounded px-3 py-1.5 text-[12px] font-medium transition-all ${on ? 'bg-[var(--cor-principal)] text-white' : 'bg-[#1d2327] text-gray-300 hover:bg-[#3c434a]'}`}
            >
              {r.label}
            </button>
          );
        })}
        <label className="ml-2 flex h-[30px] items-center gap-2 text-[12px] text-gray-300">
          <Moon className="h-4 w-4" aria-hidden />
          Escurecer
          <input type="range" min={-60} max={60} step={5} value={light} onChange={(e) => setLight(Number(e.target.value))} aria-label="Escurecer ou clarear" className="w-36 accent-[var(--cor-principal)]" />
          Clarear
          <Sun className="h-4 w-4" aria-hidden />
          <span className="w-9 tabular-nums">{light > 0 ? `+${light}` : light}%</span>
        </label>
        <div className="flex-1" />
        <button type="button" onClick={onClose} className="rounded bg-[#3c434a] px-4 py-1.5 text-[12px] text-white hover:bg-[#4c535a]">Cancelar</button>
        <button type="button" onClick={confirm} className="flex items-center gap-2 rounded bg-[var(--cor-principal)] px-4 py-1.5 text-[12px] font-bold text-white hover:bg-[var(--cor-escura)]">
          <Check className="h-4 w-4" />
          {light ? 'Aplicar' : 'Recortar'}
        </button>
      </div>

      <div className="min-h-0 flex-1 p-4 [&_.cropper-container_img]:[filter:var(--light)]" style={{ '--light': `brightness(${1 + light / 100})` } as React.CSSProperties}>
        <Cropper
          src={src}
          ref={cropperRef}
          style={{ height: '100%', width: '100%' }}
          viewMode={1}
          dragMode="move"
          autoCropArea={0.9}
          guides
          background={false}
          responsive
          checkOrientation={false}
          ready={() => { if (initial) cropperRef.current?.cropper?.setData(initial); }}
          cropstart={() => { touched.current = true; }}
        />
      </div>
    </div>
  );
}
