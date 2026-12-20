-- Defesa do estudante (falta defender / defendeu). Correr no servidor; pode correr-se mais de uma vez.
alter table esj.situacao_estudante
  add column if not exists defesa text check (defesa in ('falta', 'defendeu'));

notify pgrst, 'reload schema';
