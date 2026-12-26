-- Fecha também na base de dados as notas de quem deve propinas (pós-laboral logo que deve; laboral depois do dia 15,
-- como em lib/prazo-propinas.ts), que de outra forma se liam sem passar pelo site.
-- A dívida calcula-se como em lib/propinas.ts (situacaoDePropinas): sem ficha deve; todo o semestre até ao actual sem
-- «pago» é dívida. A função fica fora dos esquemas servidos pela API, para ninguém perguntar por ela quem deve.
create schema if not exists esj_privado;
create or replace function esj_privado.devedor(numero text) returns boolean
  language sql stable security definer set search_path to '' as
$$
  with ficha as (
    select s.regularizado, coalesce(s.matricula_estado, '') in ('trancado', 'desistiu') as parado
    from esj.situacao_estudante s where upper(s.numero_estudante) = upper(numero) limit 1
  ), curso as (
    select nullif(max(t.ano), 0) as ano from esj.turma_estudantes t where upper(t.numero_estudante) = upper(numero)
  ), registos as (
    select (r->>'ano')::int as ano, (r->>'semestre')::int as semestre, coalesce(r->>'estado', '') as estado
    from esj.definicoes d, jsonb_array_elements(coalesce(d.valor->'registos', '[]'::jsonb)) r
    where upper(d.chave) = upper('propinas:' || numero)
  ), agora as (
    select case when extract(month from now() at time zone 'Africa/Maputo') between 2 and 7 then 1 else 2 end as semestre
  )
  select case
    when not exists (select 1 from ficha) then true
    when (select parado from ficha) then exists (select 1 from registos where estado in ('falta', 'recusado', 'analise'))
    when (select ano from curso) is null then not (select regularizado from ficha)
    else exists (select 1 from registos where estado not in ('pago', '') and ano between 1 and 6 and semestre in (1, 2))
      or exists (
        select 1 from curso c, agora a, generate_series(1, 6) y, generate_series(1, 2) m
        where (y < c.ano or (y = c.ano and m <= a.semestre))
          and not exists (select 1 from registos r where r.ano = y and r.semestre = m and r.estado = 'pago'))
  end
$$;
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
     and not (esj_privado.prazo_passou(r) and esj_privado.devedor(esj.numero()))
$$;
