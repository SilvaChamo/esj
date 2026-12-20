import { NextRequest, NextResponse } from 'next/server';
import { pedirSuperAdmin } from '@/lib/gestao-api-auth';
import { emailsValidos } from '@/lib/email';
import { addSubscribers } from '@/lib/newsletter';

export const dynamic = 'force-dynamic';

/** Junta uma lista de contactos já existente (e-mails lidos no painel a partir de um ficheiro ou de texto colado). */
export async function POST(req: NextRequest) {
  if (!(await pedirSuperAdmin())) return NextResponse.json({ error: 'Sem permissão' }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const raw: unknown[] = Array.isArray(body.emails) ? body.emails.slice(0, 50_000) : [];
  const clean = raw.map((e) => String(e ?? '').trim().toLowerCase());
  const valid = emailsValidos(clean);
  if (valid.length === 0) return NextResponse.json({ error: 'Não encontrei nenhum e-mail válido.' }, { status: 400 });
  try {
    const { added, duplicates } = await addSubscribers(valid);
    return NextResponse.json({ ok: true, added, duplicates, invalid: clean.length - valid.length });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Não foi possível importar.' }, { status: 502 });
  }
}
