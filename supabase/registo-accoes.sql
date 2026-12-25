-- Registo de acções: quem mudou o quê. Só a chave de serviço o lê.
set lock_timeout = '5s';
begin;

create table if not exists esj.registo_accoes (
  id bigint generated always as identity primary key,
  quando timestamptz not null default now(),
  conta text not null,
  operacao text not null,
  tabela text not null,
  registo text,
  alteracoes jsonb,
  transaccao bigint not null default txid_current()
);
alter table esj.registo_accoes enable row level security;
revoke all on esj.registo_accoes from public, anon, authenticated;
grant select, insert on esj.registo_accoes to service_role;

create or replace function esj.registar_accao() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
declare
  claims jsonb; conta text; antes jsonb; depois jsonb; linha jsonb; mudou jsonb;
begin
  begin
    claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
    -- O cabeçalho só vale para o servidor: o navegador podia inventá-lo
    if claims->>'role' = 'service_role' then
      conta := nullif(current_setting('request.headers', true), '')::jsonb->>'x-esj-conta';
    else
      conta := claims->>'email';
    end if;
    -- Sem conta (formulários do site, tarefas automáticas) não se regista
    if conta is null then return null; end if;

    if tg_op <> 'INSERT' then antes := to_jsonb(old); end if;
    if tg_op <> 'DELETE' then depois := to_jsonb(new); end if;
    linha := coalesce(depois, antes);

    if tg_op = 'UPDATE' then
      select jsonb_object_agg(k, case
          -- Nas definições e em campos sensíveis guarda-se só o nome do campo
          when tg_table_name = 'definicoes' or k ~* 'senha|password|token|secret|assinatura|imagem|foto|corpo|conteudo|html' then 'null'::jsonb
          else jsonb_build_array(left(antes->>k, 60), left(depois->>k, 60)) end)
        into mudou
        from jsonb_object_keys(depois) k
       where depois->k is distinct from antes->k and k not in ('updated_at', 'atualizado_em', 'actualizado_em');
      if mudou is null then return null; end if;
    end if;

    insert into esj.registo_accoes (conta, operacao, tabela, registo, alteracoes)
    values (conta, tg_op, tg_table_name,
      left(coalesce(
        nullif(concat_ws(' ', linha->>'apelido', linha->>'nome'), ''),
        linha->>'titulo', linha->>'numero_estudante', linha->>'numero', linha->>'cadeira_codigo',
        linha->>'codigo', linha->>'protocolo', linha->>'chave', linha->>'email', linha->>'id'), 120),
      mudou);
  exception when others then
    -- O registo nunca impede a gravação
    raise warning 'registar_accao: %', sqlerrm;
  end;
  return null;
end $$;
revoke all on function esj.registar_accao() from public;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'esj'
    and tablename not in ('registo_accoes', 'protocolo_candidatura_seq', 'media_details')
  loop
    execute format('drop trigger if exists registar_accao on esj.%I', t);
    execute format('create trigger registar_accao after insert or update or delete on esj.%I for each row execute function esj.registar_accao()', t);
  end loop;
end $$;

commit;
notify pgrst, 'reload schema';
