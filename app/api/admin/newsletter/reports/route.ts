import { NextResponse } from 'next/server';
import { pedirSuperAdmin } from '@/lib/gestao-api-auth';
import { getAllPosts, loadState } from '@/lib/newsletter';
import { loadReads } from '@/lib/newsletter-reads';

export const dynamic = 'force-dynamic';

/** Relatório das newsletters enviadas: quantas pessoas alcançaram e quantas leram as notícias que levaram. */
export async function GET() {
  if (!(await pedirSuperAdmin())) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });
  try {
    const [state, reads, all] = await Promise.all([loadState(), loadReads(), getAllPosts()]);
    const title = (slug: string) => all.posts.find((p) => p.slug === slug)?.title ?? slug;
    const sends = state.history.map((h) => {
      const r = reads[h.at];
      return {
        at: h.at,
        news: h.news,
        recipients: h.recipients,
        reached: h.sent,
        failed: h.failed,
        tracked: Boolean(h.tracked),
        readers: r?.readers.length ?? 0,
        reads: r?.clicks ?? 0,
        top: Object.entries(r?.bySlug ?? {})
          .map(([slug, v]) => ({ slug, title: title(slug), readers: v.readers.length, clicks: v.clicks }))
          .sort((a, b) => b.readers - a.readers || b.clicks - a.clicks)
          .slice(0, 5),
      };
    });
    return NextResponse.json({ sends });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Não foi possível carregar o relatório.' }, { status: 502 });
  }
}
