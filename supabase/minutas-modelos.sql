-- Minutas criadas ou alteradas pela secretaria; as de origem estão em lib/minutas.ts.
-- Só o servidor (chave de serviço) lê e grava.
create table if not exists esj.minutas_modelos (
  slug text primary key,
  titulo text not null,
  destinatario text not null,
  campos jsonb not null default '[]'::jsonb,
  anexo text,
  sem_numero boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table esj.minutas_modelos enable row level security;
revoke all on esj.minutas_modelos from anon, authenticated;
grant all on esj.minutas_modelos to service_role;
drop policy if exists so_login_esj on esj.minutas_modelos;
create policy so_login_esj on esj.minutas_modelos as restrictive for all to authenticated using (esj.sessao_esj());
notify pgrst, 'reload schema';
