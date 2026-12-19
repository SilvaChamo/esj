-- Numeração de estudantes: um único contador por ano lectivo (é o que
-- /api/numeracao-estudantes lê e grava). Só corre com a tabela vazia.
begin;
do $$ begin
  if exists (select 1 from esj.numeracao_estudantes) then
    raise exception 'numeracao_estudantes tem linhas: juntar os contadores à mão antes de correr';
  end if;
end $$;
alter table esj.numeracao_estudantes drop constraint numeracao_estudantes_pkey;
alter table esj.numeracao_estudantes drop column curso, drop column regime;
alter table esj.numeracao_estudantes add primary key (ano_lectivo);
notify pgrst, 'reload schema';
commit;
