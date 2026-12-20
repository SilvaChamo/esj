/** Dados da ESJ para o cabeçalho e o rodapé da newsletter (os mesmos do rodapé do site) */
export const BRAND = {
  name: 'ESJ',
  tagline: 'Escola Superior de Jornalismo',
  /** Título do cabeçalho, por cima da morada */
  headline: 'Escola Superior de Jornalismo',
  address: 'Av. 24 de Julho, antiga Escola Industrial, Maputo',
  phones: ['+258 21 302 721'],
  emails: [] as string[],
  /** Redes sociais do rodapé do e-mail; `key` é o ficheiro em /images/social */
  social: [
    { key: 'facebook', url: 'https://www.facebook.com/ESJ.mz', label: 'Facebook' },
    { key: 'youtube', url: 'https://www.youtube.com/@EscolaSuperiordeJornalismo', label: 'YouTube' },
  ],
};

/** Cores da ESJ: azul dos botões e das datas, azul escuro do rodapé e azul das etiquetas */
export const GREEN = '#159bdb';
export const DARK = '#0c1d3b';
export const LIME = '#159bdb';

/** Largura do e-mail, em píxeis. */
export const EMAIL_WIDTH = 680;
/** Altura fixa da foto da notícia em destaque (todas iguais, cortadas ao centro). */
export const LEAD_IMAGE_HEIGHT = 340;

/** Data por extenso, como nos cards do site (hora de Maputo). */
export const longDate = (iso: string) => new Date(iso).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Maputo' });

/** Espaços de publicidade da newsletter: cada um tem uma única medida (píxeis) e um peso máximo da imagem (KB). O preço define-se no painel. */
export const AD_POSITIONS = {
  topo: 'Em cima do cabeçalho',
  cabecalho: 'No cabeçalho',
  depois: 'Depois do cabeçalho',
  meio: 'No meio das notícias',
  rodape: 'Em cima do rodapé',
} as const;
export type AdPosition = keyof typeof AD_POSITIONS;
export const AD_LETTER: Record<AdPosition, string> = { topo: 'A', cabecalho: 'B', depois: 'C', meio: 'D', rodape: 'E' };
/** `key` é a própria posição. O espaço do meio é o mais alto (500 px). */
export const AD_SLOTS: { key: AdPosition; position: AdPosition; w: number; h: number; kb: number }[] = [
  { key: 'topo', position: 'topo', w: 680, h: 200, kb: 120 },
  { key: 'cabecalho', position: 'cabecalho', w: 230, h: 120, kb: 30 },
  { key: 'depois', position: 'depois', w: 680, h: 200, kb: 120 },
  { key: 'meio', position: 'meio', w: 680, h: 500, kb: 300 },
  { key: 'rodape', position: 'rodape', w: 680, h: 200, kb: 120 },
];
/** Medida e peso de um espaço, como se mostra depois do nome: «Medida: 680x120px, Tamanho: 80kb». */
export const adMeasure = (s: { w: number; h: number; kb: number }) => `Medida: ${s.w}x${s.h}px, Tamanho: ${s.kb}kb`;
export const slotLabel = (key: string) => {
  const s = AD_SLOTS.find((x) => x.key === key);
  return s ? `${AD_POSITIONS[s.position]} — ${adMeasure(s)}` : key;
};
export const formatPrice = (n: number | undefined) => (typeof n === 'number' && n > 0 ? `${n.toLocaleString('pt-PT')} MT` : 'Sob consulta');
