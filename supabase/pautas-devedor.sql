-- Correr só ao publicar: fecha também na base de dados as notas de quem não está regularizado
-- (pós-laboral logo que deve; laboral depois do dia 15, como em lib/prazo-propinas.ts),
-- que de outra forma se liam sem passar pelo site.
-- A função fica fora dos esquemas servidos pela API, para ninguém perguntar por ela quem deve.
-- É «security definer»: cada estudante só vê a sua própria linha em situacao_estudante.
create schema if not exists esj_privado;
create or replace function esj_privado.devedor(numero text) returns boolean
  language sql stable security definer set search_path to '' as
$$ select exists (select 1 from esj.situacao_estudante s where upper(s.numero_estudante) = upper(numero) and not s.regularizado) $$;
revoke all on function esj_privado.devedor(text) from public, anon;
create or replace function esj_privado.prazo_passou(regime text) returns boolean
  language sql stable set search_path to '' as
$$ select regime = 'pos-laboral' or extract(day from now() at time zone 'Africa/Maputo') > 15 $$;
grant usage on schema esj_privado to authenticated;
grant execute on function esj_privado.devedor(text), esj_privado.prazo_passou(text) to authenticated;

drop policy if exists ler on esj.estudantes_notas;
create policy ler on esj.estudantes_notas for select to authenticated using (
  esj.e_equipa()
  or (estudante_id = auth.uid() and not (esj_privado.prazo_passou(regime) and esj_privado.devedor(esj.numero())))
  or (publicado and esj.pode_ver_pauta(curso, regime) and not (esj_privado.prazo_passou(regime) and esj_privado.devedor(numero_estudante)))
);

-- Quem está bloqueado também não vê a pauta dos colegas
create or replace function esj.pode_ver_pauta(c text, r text) returns boolean
  language sql stable security definer set search_path to 'esj' as
$$
  select exists (select 1 from turma_estudantes t
                 where upper(t.numero_estudante) = esj.numero() and t.curso = c and t.regime = r)
     and not (esj_privado.prazo_passou(r) and exists (select 1 from situacao_estudante s
                 where upper(s.numero_estudante) = esj.numero() and not s.regularizado))
$$;
