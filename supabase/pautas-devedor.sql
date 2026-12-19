-- Correr só ao publicar: fecha também na base de dados as notas de quem não está regularizado
-- (pós-laboral), que hoje um colega da turma ainda consegue ler sem passar pelo site.
-- A função fica fora dos esquemas servidos pela API, para ninguém perguntar por ela quem deve.
-- É «security definer»: cada estudante só vê a sua própria linha em situacao_estudante.
create schema if not exists esj_privado;
create or replace function esj_privado.devedor(numero text) returns boolean
  language sql stable security definer set search_path to '' as
$$ select exists (select 1 from esj.situacao_estudante s where upper(s.numero_estudante) = upper(numero) and not s.regularizado) $$;
revoke all on function esj_privado.devedor(text) from public, anon;
grant usage on schema esj_privado to authenticated;
grant execute on function esj_privado.devedor(text) to authenticated;

drop policy if exists ler on esj.estudantes_notas;
create policy ler on esj.estudantes_notas for select to authenticated using (
  esj.e_equipa()
  or (estudante_id = auth.uid() and not (regime = 'pos-laboral' and esj_privado.devedor(esj.numero())))
  or (publicado and esj.pode_ver_pauta(curso, regime) and not (regime = 'pos-laboral' and esj_privado.devedor(numero_estudante)))
);
