-- ESJ — Inserir uma cadeira no meio da numeração do curso
-- O código original de uma cadeira do plano (lib/curriculo.ts) continua a ser a
-- sua identidade em cadeiras_overrides; `codigo_novo` é o número que passou a ter.
alter table cadeiras_overrides add column if not exists codigo_novo text;

-- Avança as cadeiras que ocupavam o código e insere a nova, tudo ou nada.
-- p_mapa vem do maior para o menor, para os códigos não colidirem a meio.
create or replace function inserir_cadeira(
  p_curso text, p_codigo text, p_nome text, p_ano int, p_semestre int, p_mapa jsonb
) returns cadeiras_adicionais
language plpgsql set search_path = esj as $$
declare
  m jsonb;
  nova cadeiras_adicionais;
begin
  for m in select t.value from jsonb_array_elements(p_mapa) with ordinality as t(value, ordem) order by t.ordem loop
    if m->>'base' is null then
      update cadeiras_adicionais set codigo = m->>'novo' where curso = m->>'curso' and codigo = m->>'antigo';
    else
      insert into cadeiras_overrides (curso, codigo, codigo_novo) values (m->>'curso', m->>'base', m->>'novo')
      on conflict (curso, codigo) do update set codigo_novo = excluded.codigo_novo;
    end if;
    update estudantes_notas set cadeira_codigo = m->>'novo' where curso = m->>'curso' and cadeira_codigo = m->>'antigo';
    update docencia_cadeiras set cadeira_codigo = m->>'novo' where curso = m->>'curso' and cadeira_codigo = m->>'antigo';
  end loop;
  insert into cadeiras_adicionais (curso, codigo, nome, ano, semestre)
  values (p_curso, p_codigo, p_nome, p_ano, p_semestre) returning * into nova;
  return nova;
end $$;

revoke all on function inserir_cadeira(text, text, text, int, int, jsonb) from public, anon, authenticated;
grant execute on function inserir_cadeira(text, text, text, int, int, jsonb) to service_role;
