-- Definições do site lidas só pelo servidor (redes sociais, com os segredos cifrados). RLS sem políticas: só a chave de serviço entra
create table if not exists esj.definicoes (
  chave text primary key,
  valor jsonb not null,
  updated_at timestamptz not null default now()
);
alter table esj.definicoes enable row level security;
revoke all on esj.definicoes from anon, authenticated;
grant all on esj.definicoes to service_role;
notify pgrst, 'reload schema';
