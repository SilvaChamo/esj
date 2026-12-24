-- GERADO: esquema «esj» no Supabase partilhado da VisualDesign (um esquema por site).
-- Pode voltar a correr-se: no SQL Editor do Studio ou com psql -v ON_ERROR_STOP=1.
-- O search_path é só «esj»: nenhuma instrução pode tocar nas tabelas de outro site.
begin;
create schema if not exists esj;
set local search_path = esj, extensions;

-- ===== schema.sql =====
-- ESJ — schema Supabase Cloud
-- Colar no SQL Editor: https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new

create table if not exists noticias (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  excerpt text not null default '',
  body text[] not null default '{}',
  image text not null,
  date_label text not null,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists publicacoes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text not null default '',
  authors text not null default '',
  date_label text not null default '',
  venue text not null default '',
  image text not null,
  tipo text not null default 'livro' check (tipo in ('livro', 'cartaz')),
  categoria text not null default 'livro' check (categoria in ('livro', 'evento')),
  destaque boolean not null default false,
  created_at timestamptz not null default now()
);

alter table publicacoes add column if not exists categoria text not null default 'livro';

create table if not exists livros (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  image text not null,
  sort_order int not null default 0
);

create table if not exists videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null default '',
  principal boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists editais (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  file_url text not null,
  vigente boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists inscricoes (
  id uuid primary key default gen_random_uuid(),
  protocolo text unique not null,
  nome text not null,
  email text,
  telefone text,
  curso text not null,
  turno text,
  delegacao text,
  documentos jsonb not null default '{}',
  dados jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists anuncios (
  id uuid primary key default gen_random_uuid(),
  destinatarios text not null default 'Todos os estudantes',
  assunto text not null,
  mensagem text not null,
  created_at timestamptz not null default now()
);

create table if not exists newsletter (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  created_at timestamptz not null default now()
);

create table if not exists contactos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  email text not null,
  mensagem text not null,
  created_at timestamptz not null default now()
);

create table if not exists calendario_academico (
  id int primary key default 1,
  inscricoes text not null default '',
  exames text not null default '',
  resultados text not null default '',
  inicio_ano text not null default '',
  updated_at timestamptz not null default now()
);

alter table noticias enable row level security;
alter table publicacoes enable row level security;
alter table livros enable row level security;
alter table videos enable row level security;
alter table editais enable row level security;
alter table inscricoes enable row level security;
alter table anuncios enable row level security;
alter table newsletter enable row level security;
alter table contactos enable row level security;
alter table calendario_academico enable row level security;

drop policy if exists "noticias_public_read" on noticias;
drop policy if exists "noticias_auth_write" on noticias;
drop policy if exists "publicacoes_public_read" on publicacoes;
drop policy if exists "publicacoes_auth_write" on publicacoes;
drop policy if exists "livros_public_read" on livros;
drop policy if exists "livros_auth_write" on livros;
drop policy if exists "videos_public_read" on videos;
drop policy if exists "videos_auth_write" on videos;
drop policy if exists "editais_public_read" on editais;
drop policy if exists "editais_auth_write" on editais;
drop policy if exists "inscricoes_public_insert" on inscricoes;
drop policy if exists "inscricoes_auth_read" on inscricoes;
drop policy if exists "anuncios_auth_all" on anuncios;
drop policy if exists "newsletter_public_insert" on newsletter;
drop policy if exists "newsletter_auth_read" on newsletter;
drop policy if exists "contactos_public_insert" on contactos;
drop policy if exists "contactos_auth_read" on contactos;
drop policy if exists "calendario_public_read" on calendario_academico;
drop policy if exists "calendario_auth_write" on calendario_academico;

create policy "noticias_public_read" on noticias for select using (true);
create policy "noticias_auth_write" on noticias for all to authenticated using (true) with check (true);
create policy "publicacoes_public_read" on publicacoes for select using (true);
create policy "publicacoes_auth_write" on publicacoes for all to authenticated using (true) with check (true);
create policy "livros_public_read" on livros for select using (true);
create policy "livros_auth_write" on livros for all to authenticated using (true) with check (true);
create policy "videos_public_read" on videos for select using (true);
create policy "videos_auth_write" on videos for all to authenticated using (true) with check (true);
create policy "editais_public_read" on editais for select using (true);
create policy "editais_auth_write" on editais for all to authenticated using (true) with check (true);
create policy "inscricoes_public_insert" on inscricoes for insert with check (true);
create policy "inscricoes_auth_read" on inscricoes for select to authenticated using (true);
create policy "anuncios_auth_all" on anuncios for all to authenticated using (true) with check (true);
create policy "newsletter_public_insert" on newsletter for insert with check (true);
create policy "newsletter_auth_read" on newsletter for select to authenticated using (true);
drop policy if exists "newsletter_auth_write" on newsletter;
create policy "newsletter_auth_write" on newsletter for all to authenticated using (true) with check (true);
create policy "contactos_public_insert" on contactos for insert with check (true);
create policy "contactos_auth_read" on contactos for select to authenticated using (true);
create policy "calendario_public_read" on calendario_academico for select using (true);
create policy "calendario_auth_write" on calendario_academico for all to authenticated using (true) with check (true);

insert into storage.buckets (id, name, public)
values ('esj-media', 'esj-media', true)
on conflict (id) do update set public = true;

insert into storage.buckets (id, name, public)
values ('esj-inscricoes', 'esj-inscricoes', false)
on conflict (id) do nothing;

drop policy if exists "esj_media_public_read" on storage.objects;
drop policy if exists "esj_media_auth_write" on storage.objects;
drop policy if exists "esj_media_auth_update" on storage.objects;
drop policy if exists "esj_media_auth_delete" on storage.objects;
drop policy if exists "esj_inscricoes_insert" on storage.objects;
drop policy if exists "esj_inscricoes_auth_read" on storage.objects;

create policy "esj_media_public_read" on storage.objects
  for select using (bucket_id = 'esj-media');
create policy "esj_media_auth_write" on storage.objects
  for insert to authenticated with check (bucket_id = 'esj-media');
create policy "esj_media_auth_update" on storage.objects
  for update to authenticated using (bucket_id = 'esj-media');
create policy "esj_media_auth_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'esj-media');
create policy "esj_inscricoes_insert" on storage.objects
  for insert with check (bucket_id = 'esj-inscricoes');
create policy "esj_inscricoes_auth_read" on storage.objects
  for select to authenticated using (bucket_id = 'esj-inscricoes');

insert into noticias (slug, title, excerpt, body, image, date_label, published_at) values
(
  'conhecimento-que-conecta',
  'Em breve | Lançamento de Conhecimento que conecta',
  'A ESJ anuncia o lançamento da obra Experiências Metodológicas em Comunicação — conhecimento que conecta pessoas, ideias e realidades.',
  array[
    'A Escola Superior de Jornalismo anuncia o lançamento da obra Experiências Metodológicas em Comunicação, apresentada sob o mote Conhecimento que conecta pessoas, ideias e realidades.',
    'O livro reúne práticas, reflexões e caminhos metodológicos para uma comunicação mais crítica, estratégica e transformadora, ao serviço da formação e da investigação na ESJ.'
  ],
  '/livro-experiencias.jpg',
  'Setembro 2026',
  '2026-09-01'
),
(
  'lancamento-infovula',
  'Lançamento do livro Infovula',
  'Sérgio Langa e Joana Machuza apresentam Infovula na Galeria Porto de Maputo, numa sessão aberta à comunidade académica e ao público.',
  array[
    'Sérgio Langa e Joana Machuza apresentam Infovula na Galeria Porto de Maputo, numa sessão aberta à comunidade académica e ao público.',
    'A obra discute a qualidade da informação na televisão em Moçambique e reforça o papel da ESJ na produção e divulgação de conhecimento.'
  ],
  '/livro-infovula.jpg',
  '24 de Junho de 2026',
  '2026-06-24'
),
(
  'esj-18-anos',
  'ESJ celebra 18 anos de ensino',
  'A Escola Superior de Jornalismo assinala 18 anos a formar profissionais nas Ciências da Comunicação e da Informação, em Maputo e em Manica.',
  array[
    'A Escola Superior de Jornalismo assinala 18 anos a formar profissionais nas Ciências da Comunicação e da Informação.',
    'Com sede em Maputo e delegação académica em Manica, a instituição continua a ligar a sala de aula à redacção, à pesquisa e à vida pública.'
  ],
  '/studentes.jpg',
  '13 de Maio de 2026',
  '2026-05-13'
),
(
  'iii-conferencia-comunicacao',
  'III Conferência Internacional das Ciências da Comunicação',
  'Investigadores e profissionais reuniram-se no IPAJ, em Maputo, para debater o jornalismo, a era digital e o papel dos media na democracia.',
  array[
    'A III Conferência Internacional das Ciências da Comunicação reuniu investigadores e profissionais no IPAJ, em Maputo.',
    'O encontro debateu o jornalismo, os desafios da era digital e o papel dos media na consolidação da democracia moçambicana.'
  ],
  '/Confefencias.jpg',
  'Novembro 2025',
  '2025-11-05'
),
(
  'barometro-comunicacao-social',
  'ESJ apresenta o Barómetro da Comunicação Social',
  'O GABINFO apresentou o Barómetro da Comunicação Social, projecto da ESJ para reforçar a transparência e o pluralismo informativo no país.',
  array[
    'O Gabinete de Informação apresentou o Barómetro da Comunicação Social, projecto concebido pela Escola Superior de Jornalismo.',
    'A iniciativa pretende reforçar a transparência pública, o pluralismo informativo e a produção de conhecimento sobre o sector dos media em Moçambique.'
  ],
  '/Estudio.jpg',
  '4 de Setembro de 2026',
  '2026-09-04'
),
(
  'noivas-do-homem-maduro',
  'Lançamento de As Noivas do Homem Maduro',
  'Isaías Carlos Fuel apresenta As Noivas do Homem Maduro na sala de conferências da ESJ, com apresentação de Alexandre Dinis Zavala.',
  array[
    'A ESJ acolhe o lançamento de As Noivas do Homem Maduro, de Isaías Carlos Fuel, com apresentação de Alexandre Dinis Zavala.',
    'A sessão realiza-se na sala de conferências da escola e está aberta à comunidade académica.'
  ],
  '/livro-noivas.jpg',
  '25 de Maio de 2026',
  '2026-05-25'
),
(
  'exames-admissao-2026',
  'Exames de admissão ao ano lectivo 2026',
  'As provas de Português e História realizaram-se em todo o país, para as licenciaturas em Maputo e na delegação académica de Manica.',
  array[
    'Os exames de admissão à ESJ realizaram-se a 5 de Fevereiro de 2026, com provas de Português e História.',
    'As candidaturas decorreram de Novembro de 2025 a Janeiro de 2026, para as licenciaturas em Maputo e na delegação de Manica.'
  ],
  '/Banner-website-ESJ-Final4-3-1.jpg',
  '5 de Fevereiro de 2026',
  '2026-02-05'
),
(
  'jornalista-plataformas-digitais',
  'Jornalista deve dominar plataformas digitais',
  'Paulo da Conceição falou aos estudantes da ESJ sobre ética, verificação da informação e o domínio das plataformas digitais.',
  array[
    'O chefe da Redacção do Jornal Notícias, Paulo da Conceição, falou aos estudantes da ESJ sobre o perfil do jornalista na era digital.',
    'Sublinhou o domínio das plataformas digitais, o pensamento crítico, a ética e a capacidade de verificação perante a inteligência artificial.'
  ],
  '/Estudio.jpg',
  '26 de Março de 2026',
  '2026-03-26'
)
on conflict (slug) do nothing;

insert into publicacoes (title, subtitle, authors, date_label, venue, image, tipo, destaque)
select
  'Infovula',
  'Do pauperismo semântico à qualidade da informação da televisão em Moçambique',
  E'Sérgio Langa\nJoana Machuza',
  '24/06/2026',
  'Porto de Maputo',
  '/livro-infovula.jpg',
  'livro',
  true
where not exists (select 1 from publicacoes);

insert into publicacoes (title, subtitle, authors, date_label, venue, image, tipo, categoria, destaque)
select
  'Agenda de eventos da ESJ',
  'Conferências, colóquios e a Semana da Comunicação e Informação',
  '',
  'Brevemente',
  'Campus da ESJ, Maputo',
  '/Sala de conferencias.jpg',
  'cartaz',
  'evento',
  true
where not exists (select 1 from publicacoes where categoria = 'evento');

insert into calendario_academico (id, inscricoes, exames, resultados, inicio_ano)
select
  1,
  'O prazo de pré-inscrição para o ano lectivo 2026 encontra-se encerrado. O próximo período, para o ano lectivo 2027, deverá abrir em Novembro.',
  'Provas de Português e História, para todas as licenciaturas, nos regimes diurno e pós-laboral, em data e local a anunciar no edital do próximo ciclo de admissão.',
  'Divulgados pela Secretaria Académica através deste portal, após a correcção dos exames de admissão.',
  'Datas de matrículas, acolhimento aos novos estudantes e início das aulas publicadas no edital de admissão do próximo ciclo, disponível nesta página e em /edital.'
where not exists (select 1 from calendario_academico where id = 1);

insert into livros (title, image, sort_order)
select * from (values
  ('Infovula', '/livro-infovula.jpg', 1),
  ('As Noivas do Homem Maduro', '/livro-noivas.jpg', 2),
  ('Conhecimento que conecta', '/livro-experiencias.jpg', 3)
) as v(title, image, sort_order)
where not exists (select 1 from livros);

alter table inscricoes add column if not exists nivel text not null default 'Licenciatura';

alter table newsletter add column if not exists telefone text not null default '';

alter table anuncios add column if not exists canal text not null default 'sms';
alter table anuncios add column if not exists enviados int not null default 0;
alter table anuncios add column if not exists falhados int not null default 0;

alter table noticias add column if not exists estado text not null default 'publicado';
alter table videos add column if not exists principal boolean not null default false;

drop policy if exists "noticias_public_read" on noticias;
create policy "noticias_public_read" on noticias
  for select using (coalesce(estado, 'publicado') = 'publicado');

create table if not exists pauta_admissao (
  id uuid primary key default gen_random_uuid(),
  ano_lectivo text not null default '2026',
  nivel text not null default 'Licenciatura',
  curso text not null,
  regime text not null,
  apelido text not null,
  nome text not null,
  nota_portugues numeric(5,2) not null,
  nota_historia numeric(5,2) not null,
  publicado boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists pauta_admissao_filtro_idx
  on pauta_admissao (ano_lectivo, nivel, curso, regime, publicado);

alter table pauta_admissao enable row level security;

drop policy if exists "pauta_public_read" on pauta_admissao;
drop policy if exists "pauta_auth_write" on pauta_admissao;

create policy "pauta_public_read" on pauta_admissao
  for select using (publicado = true);

create policy "pauta_auth_write" on pauta_admissao
  for all to authenticated using (true) with check (true);

insert into pauta_admissao
  (ano_lectivo, nivel, curso, regime, apelido, nome, nota_portugues, nota_historia, publicado)
select * from (values
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Alfredo', 'Ana Maria', 9.50, 7.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Banze', 'Carlos Eduardo', 14.00, 6.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Bila', 'Esperança', 12.50, 10.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Buque', 'João Pedro', 6.00, 12.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Chauque', 'Lurdes', 5.50, 11.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Chirindza', 'Pedro António', 6.00, 6.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Chissano', 'Fátima', 11.00, 16.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Come', 'Miguel', 6.50, 8.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Cossa', 'Helena', 14.00, 18.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Cuamba', 'Daniel', 13.00, 10.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Cuinica', 'Inês', 18.50, 5.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Cumbe', 'Rui', 17.00, 9.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Dava', 'Teresa', 7.00, 6.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Francisco', 'Armando', 9.50, 16.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Gove', 'Belinda', 7.50, 13.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Guambe', 'Custódio', 14.00, 10.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Langa', 'Deolinda', 12.50, 6.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Lichucha', 'Emídio', 6.00, 8.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Mabunda', 'Felismina', 14.50, 11.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Machaieie', 'Guilherme', 9.50, 13.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Machel', 'Hortência', 11.50, 9.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Mahumana', 'Ivan', 16.00, 15.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Mandlate', 'Jacinta', 8.50, 13.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Manjate', 'Kelvin', 12.50, 17.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Massinga', 'Leonor', 15.00, 9.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Matavele', 'Marcelino', 18.50, 6.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Matsimbe', 'Nádia', 11.00, 15.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Mavie', 'Osvaldo', 7.00, 12.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Mazuze', 'Palmira', 5.50, 14.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Mondlane', 'Quitéria', 15.50, 13.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Muchanga', 'Rogério', 17.50, 9.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Muianga', 'Sérgio', 14.50, 13.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Nacir', 'Tânia', 13.00, 11.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Nhaca', 'Ussene', 17.00, 18.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Nhamona', 'Vitória', 11.50, 14.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Nhantumbo', 'Wilson', 6.00, 15.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Nhassengo', 'Xavier', 14.00, 19.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Ngovene', 'Yolanda', 16.50, 9.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Novela', 'Zacarias', 10.50, 14.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Sambo', 'Adélia', 5.50, 11.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Simango', 'Bento', 7.50, 6.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Sitoe', 'Cremilda', 6.00, 16.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Sumbana', 'Domingos', 7.00, 8.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Tembe', 'Edna', 10.50, 17.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Timana', 'Faruk', 6.00, 11.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Tivane', 'Graciete', 12.50, 17.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Tovela', 'Hélio', 16.50, 17.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Ubisse', 'Isaura', 9.00, 11.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Wate', 'Júlio', 10.00, 17.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Zandamela', 'Lídia', 18.50, 7.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Zavala', 'Ana Maria', 7.50, 8.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Amade', 'Carlos Eduardo', 8.50, 12.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Bata', 'Esperança', 13.00, 8.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Chambal', 'João Pedro', 5.00, 11.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Dimande', 'Lurdes', 10.00, 13.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Estevao', 'Pedro António', 18.50, 14.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Faife', 'Fátima', 12.00, 13.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Guilundo', 'Miguel', 14.50, 6.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Hunguana', 'Helena', 17.50, 16.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Inguane', 'Daniel', 17.00, 16.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Jamal', 'Inês', 10.50, 10.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Kambeu', 'Rui', 6.50, 14.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Luis', 'Teresa', 6.00, 6.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Macuacua', 'Armando', 8.00, 7.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Nhabinde', 'Belinda', 10.00, 5.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Ossumane', 'Custódio', 5.00, 7.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Paulo', 'Deolinda', 6.50, 10.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Quisse', 'Emídio', 5.50, 17.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Rafael', 'Felismina', 13.50, 7.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Sitole', 'Guilherme', 8.50, 10.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Tamele', 'Hortência', 10.00, 6.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Uamusse', 'Ivan', 17.00, 19.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Vilanculos', 'Jacinta', 11.50, 12.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Wamusse', 'Kelvin', 6.00, 6.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Ximenes', 'Leonor', 10.00, 8.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Yassine', 'Marcelino', 16.50, 7.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Zunguza', 'Nádia', 5.50, 18.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Abudo', 'Osvaldo', 12.50, 7.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Bene', 'Palmira', 12.50, 5.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Coana', 'Quitéria', 12.50, 18.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Duma', 'Rogério', 17.00, 14.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Eugenio', 'Sérgio', 8.50, 10.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Fumo', 'Tânia', 7.50, 16.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Gundane', 'Ussene', 12.50, 16.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Homba', 'Vitória', 9.50, 8.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Iassine', 'Wilson', 16.50, 19.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Jose', 'Xavier', 17.00, 16.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Kalimo', 'Yolanda', 16.50, 15.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Lopes', 'Zacarias', 8.00, 12.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Mabjaia', 'Adélia', 10.00, 5.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Nhachungue', 'Bento', 5.50, 9.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Omar', 'Cremilda', 8.50, 14.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Pelembe', 'Domingos', 18.50, 11.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Quim', 'Edna', 18.00, 19.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Rungo', 'Faruk', 18.50, 10.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Salimo', 'Graciete', 8.00, 8.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Undela', 'Hélio', 8.00, 8.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Viola', 'Isaura', 13.50, 17.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Wetela', 'Júlio', 17.00, 11.50, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Diurno', 'Zeca', 'Lídia', 14.00, 16.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Pós-laboral', 'Alberto', 'Helena', 15.00, 14.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Pós-laboral', 'Cossa', 'Daniel', 10.00, 11.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Pós-laboral', 'Machel', 'Inês', 7.50, 8.00, true),
  ('2026', 'Licenciatura', 'Jornalismo', 'Pós-laboral', 'Tembe', 'Rui', 13.00, 12.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Alfredo', 'Ana Maria', 9.50, 7.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Banze', 'Carlos Eduardo', 14.00, 6.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Bila', 'Esperança', 12.50, 10.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Buque', 'João Pedro', 6.00, 12.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Chauque', 'Lurdes', 5.50, 11.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Chirindza', 'Pedro António', 6.00, 6.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Chissano', 'Fátima', 11.00, 16.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Come', 'Miguel', 6.50, 8.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Cossa', 'Helena', 14.00, 18.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Cuamba', 'Daniel', 13.00, 10.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Cuinica', 'Inês', 18.50, 5.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Cumbe', 'Rui', 17.00, 9.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Dava', 'Teresa', 7.00, 6.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Francisco', 'Armando', 9.50, 16.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Gove', 'Belinda', 7.50, 13.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Guambe', 'Custódio', 14.00, 10.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Langa', 'Deolinda', 12.50, 6.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Lichucha', 'Emídio', 6.00, 8.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Mabunda', 'Felismina', 14.50, 11.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Machaieie', 'Guilherme', 9.50, 13.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Machel', 'Hortência', 11.50, 9.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Mahumana', 'Ivan', 16.00, 15.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Mandlate', 'Jacinta', 8.50, 13.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Manjate', 'Kelvin', 12.50, 17.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Massinga', 'Leonor', 15.00, 9.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Matavele', 'Marcelino', 18.50, 6.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Matsimbe', 'Nádia', 11.00, 15.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Mavie', 'Osvaldo', 7.00, 12.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Mazuze', 'Palmira', 5.50, 14.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Mondlane', 'Quitéria', 15.50, 13.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Muchanga', 'Rogério', 17.50, 9.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Muianga', 'Sérgio', 14.50, 13.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Nacir', 'Tânia', 13.00, 11.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Nhaca', 'Ussene', 17.00, 18.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Nhamona', 'Vitória', 11.50, 14.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Nhantumbo', 'Wilson', 6.00, 15.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Nhassengo', 'Xavier', 14.00, 19.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Ngovene', 'Yolanda', 16.50, 9.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Novela', 'Zacarias', 10.50, 14.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Sambo', 'Adélia', 5.50, 11.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Simango', 'Bento', 7.50, 6.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Sitoe', 'Cremilda', 6.00, 16.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Sumbana', 'Domingos', 7.00, 8.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Tembe', 'Edna', 10.50, 17.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Timana', 'Faruk', 6.00, 11.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Tivane', 'Graciete', 12.50, 17.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Tovela', 'Hélio', 16.50, 17.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Ubisse', 'Isaura', 9.00, 11.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Wate', 'Júlio', 10.00, 17.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Zandamela', 'Lídia', 18.50, 7.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Zavala', 'Ana Maria', 7.50, 8.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Amade', 'Carlos Eduardo', 8.50, 12.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Bata', 'Esperança', 13.00, 8.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Chambal', 'João Pedro', 5.00, 11.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Dimande', 'Lurdes', 10.00, 13.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Estevao', 'Pedro António', 18.50, 14.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Faife', 'Fátima', 12.00, 13.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Guilundo', 'Miguel', 14.50, 6.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Hunguana', 'Helena', 17.50, 16.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Inguane', 'Daniel', 17.00, 16.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Jamal', 'Inês', 10.50, 10.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Kambeu', 'Rui', 6.50, 14.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Luis', 'Teresa', 6.00, 6.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Macuacua', 'Armando', 8.00, 7.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Nhabinde', 'Belinda', 10.00, 5.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Ossumane', 'Custódio', 5.00, 7.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Paulo', 'Deolinda', 6.50, 10.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Quisse', 'Emídio', 5.50, 17.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Rafael', 'Felismina', 13.50, 7.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Sitole', 'Guilherme', 8.50, 10.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Tamele', 'Hortência', 10.00, 6.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Uamusse', 'Ivan', 17.00, 19.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Vilanculos', 'Jacinta', 11.50, 12.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Wamusse', 'Kelvin', 6.00, 6.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Ximenes', 'Leonor', 10.00, 8.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Yassine', 'Marcelino', 16.50, 7.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Zunguza', 'Nádia', 5.50, 18.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Abudo', 'Osvaldo', 12.50, 7.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Bene', 'Palmira', 12.50, 5.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Coana', 'Quitéria', 12.50, 18.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Duma', 'Rogério', 17.00, 14.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Eugenio', 'Sérgio', 8.50, 10.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Fumo', 'Tânia', 7.50, 16.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Gundane', 'Ussene', 12.50, 16.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Homba', 'Vitória', 9.50, 8.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Iassine', 'Wilson', 16.50, 19.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Jose', 'Xavier', 17.00, 16.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Kalimo', 'Yolanda', 16.50, 15.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Lopes', 'Zacarias', 8.00, 12.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Mabjaia', 'Adélia', 10.00, 5.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Nhachungue', 'Bento', 5.50, 9.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Omar', 'Cremilda', 8.50, 14.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Pelembe', 'Domingos', 18.50, 11.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Quim', 'Edna', 18.00, 19.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Rungo', 'Faruk', 18.50, 10.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Salimo', 'Graciete', 8.00, 8.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Undela', 'Hélio', 8.00, 8.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Viola', 'Isaura', 13.50, 17.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Wetela', 'Júlio', 17.00, 11.50, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Diurno', 'Zeca', 'Lídia', 14.00, 16.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Pós-laboral', 'Alberto', 'Helena', 15.00, 14.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Pós-laboral', 'Cossa', 'Daniel', 10.00, 11.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Pós-laboral', 'Machel', 'Inês', 7.50, 8.00, true),
  ('2026', 'Licenciatura', 'Publicidade e Marketing', 'Pós-laboral', 'Tembe', 'Rui', 13.00, 12.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Alfredo', 'Ana Maria', 9.50, 7.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Banze', 'Carlos Eduardo', 14.00, 6.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Bila', 'Esperança', 12.50, 10.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Buque', 'João Pedro', 6.00, 12.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Chauque', 'Lurdes', 5.50, 11.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Chirindza', 'Pedro António', 6.00, 6.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Chissano', 'Fátima', 11.00, 16.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Come', 'Miguel', 6.50, 8.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Cossa', 'Helena', 14.00, 18.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Cuamba', 'Daniel', 13.00, 10.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Cuinica', 'Inês', 18.50, 5.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Cumbe', 'Rui', 17.00, 9.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Dava', 'Teresa', 7.00, 6.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Francisco', 'Armando', 9.50, 16.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Gove', 'Belinda', 7.50, 13.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Guambe', 'Custódio', 14.00, 10.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Langa', 'Deolinda', 12.50, 6.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Lichucha', 'Emídio', 6.00, 8.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Mabunda', 'Felismina', 14.50, 11.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Machaieie', 'Guilherme', 9.50, 13.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Machel', 'Hortência', 11.50, 9.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Mahumana', 'Ivan', 16.00, 15.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Mandlate', 'Jacinta', 8.50, 13.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Manjate', 'Kelvin', 12.50, 17.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Massinga', 'Leonor', 15.00, 9.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Matavele', 'Marcelino', 18.50, 6.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Matsimbe', 'Nádia', 11.00, 15.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Mavie', 'Osvaldo', 7.00, 12.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Mazuze', 'Palmira', 5.50, 14.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Mondlane', 'Quitéria', 15.50, 13.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Muchanga', 'Rogério', 17.50, 9.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Muianga', 'Sérgio', 14.50, 13.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Nacir', 'Tânia', 13.00, 11.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Nhaca', 'Ussene', 17.00, 18.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Nhamona', 'Vitória', 11.50, 14.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Nhantumbo', 'Wilson', 6.00, 15.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Nhassengo', 'Xavier', 14.00, 19.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Ngovene', 'Yolanda', 16.50, 9.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Novela', 'Zacarias', 10.50, 14.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Sambo', 'Adélia', 5.50, 11.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Simango', 'Bento', 7.50, 6.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Sitoe', 'Cremilda', 6.00, 16.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Sumbana', 'Domingos', 7.00, 8.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Tembe', 'Edna', 10.50, 17.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Timana', 'Faruk', 6.00, 11.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Tivane', 'Graciete', 12.50, 17.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Tovela', 'Hélio', 16.50, 17.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Ubisse', 'Isaura', 9.00, 11.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Wate', 'Júlio', 10.00, 17.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Zandamela', 'Lídia', 18.50, 7.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Zavala', 'Ana Maria', 7.50, 8.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Amade', 'Carlos Eduardo', 8.50, 12.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Bata', 'Esperança', 13.00, 8.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Chambal', 'João Pedro', 5.00, 11.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Dimande', 'Lurdes', 10.00, 13.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Estevao', 'Pedro António', 18.50, 14.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Faife', 'Fátima', 12.00, 13.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Guilundo', 'Miguel', 14.50, 6.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Hunguana', 'Helena', 17.50, 16.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Inguane', 'Daniel', 17.00, 16.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Jamal', 'Inês', 10.50, 10.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Kambeu', 'Rui', 6.50, 14.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Luis', 'Teresa', 6.00, 6.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Macuacua', 'Armando', 8.00, 7.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Nhabinde', 'Belinda', 10.00, 5.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Ossumane', 'Custódio', 5.00, 7.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Paulo', 'Deolinda', 6.50, 10.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Quisse', 'Emídio', 5.50, 17.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Rafael', 'Felismina', 13.50, 7.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Sitole', 'Guilherme', 8.50, 10.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Tamele', 'Hortência', 10.00, 6.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Uamusse', 'Ivan', 17.00, 19.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Vilanculos', 'Jacinta', 11.50, 12.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Wamusse', 'Kelvin', 6.00, 6.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Ximenes', 'Leonor', 10.00, 8.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Yassine', 'Marcelino', 16.50, 7.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Zunguza', 'Nádia', 5.50, 18.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Abudo', 'Osvaldo', 12.50, 7.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Bene', 'Palmira', 12.50, 5.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Coana', 'Quitéria', 12.50, 18.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Duma', 'Rogério', 17.00, 14.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Eugenio', 'Sérgio', 8.50, 10.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Fumo', 'Tânia', 7.50, 16.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Gundane', 'Ussene', 12.50, 16.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Homba', 'Vitória', 9.50, 8.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Iassine', 'Wilson', 16.50, 19.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Jose', 'Xavier', 17.00, 16.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Kalimo', 'Yolanda', 16.50, 15.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Lopes', 'Zacarias', 8.00, 12.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Mabjaia', 'Adélia', 10.00, 5.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Nhachungue', 'Bento', 5.50, 9.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Omar', 'Cremilda', 8.50, 14.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Pelembe', 'Domingos', 18.50, 11.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Quim', 'Edna', 18.00, 19.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Rungo', 'Faruk', 18.50, 10.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Salimo', 'Graciete', 8.00, 8.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Undela', 'Hélio', 8.00, 8.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Viola', 'Isaura', 13.50, 17.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Wetela', 'Júlio', 17.00, 11.50, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Diurno', 'Zeca', 'Lídia', 14.00, 16.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Pós-laboral', 'Alberto', 'Helena', 15.00, 14.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Pós-laboral', 'Cossa', 'Daniel', 10.00, 11.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Pós-laboral', 'Machel', 'Inês', 7.50, 8.00, true),
  ('2026', 'Licenciatura', 'Relações Públicas', 'Pós-laboral', 'Tembe', 'Rui', 13.00, 12.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Alfredo', 'Ana Maria', 9.50, 7.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Banze', 'Carlos Eduardo', 14.00, 6.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Bila', 'Esperança', 12.50, 10.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Buque', 'João Pedro', 6.00, 12.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Chauque', 'Lurdes', 5.50, 11.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Chirindza', 'Pedro António', 6.00, 6.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Chissano', 'Fátima', 11.00, 16.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Come', 'Miguel', 6.50, 8.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Cossa', 'Helena', 14.00, 18.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Cuamba', 'Daniel', 13.00, 10.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Cuinica', 'Inês', 18.50, 5.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Cumbe', 'Rui', 17.00, 9.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Dava', 'Teresa', 7.00, 6.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Francisco', 'Armando', 9.50, 16.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Gove', 'Belinda', 7.50, 13.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Guambe', 'Custódio', 14.00, 10.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Langa', 'Deolinda', 12.50, 6.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Lichucha', 'Emídio', 6.00, 8.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Mabunda', 'Felismina', 14.50, 11.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Machaieie', 'Guilherme', 9.50, 13.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Machel', 'Hortência', 11.50, 9.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Mahumana', 'Ivan', 16.00, 15.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Mandlate', 'Jacinta', 8.50, 13.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Manjate', 'Kelvin', 12.50, 17.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Massinga', 'Leonor', 15.00, 9.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Matavele', 'Marcelino', 18.50, 6.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Matsimbe', 'Nádia', 11.00, 15.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Mavie', 'Osvaldo', 7.00, 12.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Mazuze', 'Palmira', 5.50, 14.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Mondlane', 'Quitéria', 15.50, 13.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Muchanga', 'Rogério', 17.50, 9.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Muianga', 'Sérgio', 14.50, 13.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Nacir', 'Tânia', 13.00, 11.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Nhaca', 'Ussene', 17.00, 18.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Nhamona', 'Vitória', 11.50, 14.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Nhantumbo', 'Wilson', 6.00, 15.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Nhassengo', 'Xavier', 14.00, 19.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Ngovene', 'Yolanda', 16.50, 9.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Novela', 'Zacarias', 10.50, 14.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Sambo', 'Adélia', 5.50, 11.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Simango', 'Bento', 7.50, 6.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Sitoe', 'Cremilda', 6.00, 16.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Sumbana', 'Domingos', 7.00, 8.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Tembe', 'Edna', 10.50, 17.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Timana', 'Faruk', 6.00, 11.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Tivane', 'Graciete', 12.50, 17.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Tovela', 'Hélio', 16.50, 17.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Ubisse', 'Isaura', 9.00, 11.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Wate', 'Júlio', 10.00, 17.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Zandamela', 'Lídia', 18.50, 7.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Zavala', 'Ana Maria', 7.50, 8.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Amade', 'Carlos Eduardo', 8.50, 12.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Bata', 'Esperança', 13.00, 8.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Chambal', 'João Pedro', 5.00, 11.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Dimande', 'Lurdes', 10.00, 13.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Estevao', 'Pedro António', 18.50, 14.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Faife', 'Fátima', 12.00, 13.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Guilundo', 'Miguel', 14.50, 6.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Hunguana', 'Helena', 17.50, 16.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Inguane', 'Daniel', 17.00, 16.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Jamal', 'Inês', 10.50, 10.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Kambeu', 'Rui', 6.50, 14.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Luis', 'Teresa', 6.00, 6.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Macuacua', 'Armando', 8.00, 7.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Nhabinde', 'Belinda', 10.00, 5.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Ossumane', 'Custódio', 5.00, 7.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Paulo', 'Deolinda', 6.50, 10.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Quisse', 'Emídio', 5.50, 17.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Rafael', 'Felismina', 13.50, 7.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Sitole', 'Guilherme', 8.50, 10.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Tamele', 'Hortência', 10.00, 6.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Uamusse', 'Ivan', 17.00, 19.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Vilanculos', 'Jacinta', 11.50, 12.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Wamusse', 'Kelvin', 6.00, 6.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Ximenes', 'Leonor', 10.00, 8.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Yassine', 'Marcelino', 16.50, 7.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Zunguza', 'Nádia', 5.50, 18.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Abudo', 'Osvaldo', 12.50, 7.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Bene', 'Palmira', 12.50, 5.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Coana', 'Quitéria', 12.50, 18.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Duma', 'Rogério', 17.00, 14.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Eugenio', 'Sérgio', 8.50, 10.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Fumo', 'Tânia', 7.50, 16.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Gundane', 'Ussene', 12.50, 16.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Homba', 'Vitória', 9.50, 8.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Iassine', 'Wilson', 16.50, 19.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Jose', 'Xavier', 17.00, 16.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Kalimo', 'Yolanda', 16.50, 15.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Lopes', 'Zacarias', 8.00, 12.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Mabjaia', 'Adélia', 10.00, 5.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Nhachungue', 'Bento', 5.50, 9.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Omar', 'Cremilda', 8.50, 14.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Pelembe', 'Domingos', 18.50, 11.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Quim', 'Edna', 18.00, 19.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Rungo', 'Faruk', 18.50, 10.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Salimo', 'Graciete', 8.00, 8.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Undela', 'Hélio', 8.00, 8.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Viola', 'Isaura', 13.50, 17.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Wetela', 'Júlio', 17.00, 11.50, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Diurno', 'Zeca', 'Lídia', 14.00, 16.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Pós-laboral', 'Alberto', 'Helena', 15.00, 14.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Pós-laboral', 'Cossa', 'Daniel', 10.00, 11.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Pós-laboral', 'Machel', 'Inês', 7.50, 8.00, true),
  ('2026', 'Licenciatura', 'Biblioteconomia e Documentação', 'Pós-laboral', 'Tembe', 'Rui', 13.00, 12.50, true)
) as v(ano_lectivo, nivel, curso, regime, apelido, nome, nota_portugues, nota_historia, publicado)
where not exists (select 1 from pauta_admissao);

create table if not exists media_details (
  id uuid primary key default gen_random_uuid(),
  file_name text not null unique,
  alt_text text,
  title text,
  caption text,
  description text,
  updated_at timestamptz not null default now()
);

alter table media_details enable row level security;

drop policy if exists "media_details_public_read" on media_details;
drop policy if exists "media_details_auth_write" on media_details;

create policy "media_details_public_read" on media_details for select using (true);
create policy "media_details_auth_write" on media_details for all to authenticated using (true) with check (true);

create table if not exists folha_academica (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  file_url text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table folha_academica enable row level security;

drop policy if exists "folha_public_read" on folha_academica;
drop policy if exists "folha_auth_write" on folha_academica;

create policy "folha_public_read" on folha_academica for select using (true);
create policy "folha_auth_write" on folha_academica for all to authenticated using (true) with check (true);

-- Biblioteca científica (acervo / produção científica)
-- Pode correr isolado no SQL Editor do Supabase.

create table if not exists biblioteca_cientifica (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  titulo text not null,
  curso text not null check (curso in ('JJ', 'PM', 'RP', 'BD')),
  tipo text not null check (
    tipo in ('monografia', 'projecto-experimental', 'relatorio-estagio', 'artigo')
  ),
  ramos text not null default '',
  tutor text not null default '',
  avaliador text not null default '',
  numero_estudante text not null default '',
  ano int not null,
  autores text[] not null default '{}',
  resumo text not null default '',
  ficheiro text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists biblioteca_cientifica_curso_idx on biblioteca_cientifica (curso);
create index if not exists biblioteca_cientifica_tipo_idx on biblioteca_cientifica (tipo);
create index if not exists biblioteca_cientifica_ano_idx on biblioteca_cientifica (ano desc);

alter table biblioteca_cientifica enable row level security;

drop policy if exists "biblioteca_cientifica_public_read" on biblioteca_cientifica;
drop policy if exists "biblioteca_cientifica_auth_write" on biblioteca_cientifica;

create policy "biblioteca_cientifica_public_read"
  on biblioteca_cientifica for select using (true);

create policy "biblioteca_cientifica_auth_write"
  on biblioteca_cientifica for all to authenticated using (true) with check (true);

alter table biblioteca_cientifica add column if not exists avaliador text not null default '';
alter table biblioteca_cientifica add column if not exists numero_estudante text not null default '';

-- Docência (materiais de ensino partilhados pelos docentes por cadeira)
-- Pode correr isolado no SQL Editor do Supabase.

create table if not exists docencia_materiais (
  id uuid primary key default gen_random_uuid(),
  curso text not null check (
    curso in ('jornalismo', 'publicidade-e-marketing', 'relacoes-publicas', 'biblioteconomia-e-documentacao')
  ),
  cadeira text not null,
  cadeira_slug text not null,
  tipo text not null check (tipo in ('pauta', 'livro', 'outro')),
  titulo text not null,
  ficheiro text not null,
  autor text,
  autor_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists docencia_materiais_curso_idx on docencia_materiais (curso);
create index if not exists docencia_materiais_cadeira_idx on docencia_materiais (curso, cadeira_slug);

-- Acesso restrito: só contas autenticadas (pessoal da ESJ) leem e escrevem.
-- Leitura, edição e eliminação ficam partilhadas entre o pessoal (mesmo
-- critério dos álbuns/galeria); só a criação exige que o autor seja o
-- próprio utilizador, para não se poder publicar material em nome de outro.
alter table docencia_materiais enable row level security;

drop policy if exists "docencia_materiais_auth_all" on docencia_materiais;
drop policy if exists "docencia_materiais_read" on docencia_materiais;
drop policy if exists "docencia_materiais_insert" on docencia_materiais;
drop policy if exists "docencia_materiais_update" on docencia_materiais;
drop policy if exists "docencia_materiais_delete" on docencia_materiais;

create policy "docencia_materiais_read"
  on docencia_materiais for select to authenticated using (true);

create policy "docencia_materiais_insert"
  on docencia_materiais for insert to authenticated with check (autor_id = auth.uid());

create policy "docencia_materiais_update"
  on docencia_materiais for update to authenticated using (true) with check (true);

create policy "docencia_materiais_delete"
  on docencia_materiais for delete to authenticated using (true);
-- Eventos editoriais ESJ (cartaz A4 → arquivo → página)
-- Correr no SQL Editor do Supabase se a tabela ainda não existir.

create table if not exists eventos_esj (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  tipo text not null check (tipo in ('conferencia', 'semana', 'coloquio')),
  titulo text not null,
  resumo text not null default '',
  descricao text not null default '',
  cartaz_url text not null,
  data_inicio date not null,
  data_fim date,
  hora text not null default '',
  local text not null default '',
  convidado text not null default '',
  oradores text not null default '',
  programa jsonb not null default '[]'::jsonb,
  galeria_urls jsonb not null default '[]'::jsonb,
  documentos jsonb not null default '[]'::jsonb,
  inscricao_url text not null default '',
  estado text not null default 'proximo' check (estado in ('proximo', 'realizado')),
  publicado boolean not null default true,
  created_by text,
  created_by_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists eventos_esj_tipo_idx on eventos_esj (tipo);
create index if not exists eventos_esj_data_idx on eventos_esj (data_inicio desc);
create index if not exists eventos_esj_estado_idx on eventos_esj (estado);

alter table eventos_esj enable row level security;

drop policy if exists "eventos_esj_public_read" on eventos_esj;
drop policy if exists "eventos_esj_auth_write" on eventos_esj;

create policy "eventos_esj_public_read"
  on eventos_esj for select using (publicado = true);

create policy "eventos_esj_auth_write"
  on eventos_esj for all to authenticated using (true) with check (true);


-- ===== noticias-visualizacoes.sql =====
-- ESJ — contagem real de visualizações por notícia, para a secção
-- "Notícias mais lidas" reflectir dados verdadeiros em vez de uma lista
-- arbitrária (por data). Colar no SQL Editor do Supabase.

alter table noticias add column if not exists views integer not null default 0;

create or replace function incrementar_visualizacao_noticia(noticia_slug text)
returns void
language sql
security definer
set search_path = esj
as $$
  update noticias set views = views + 1 where slug = noticia_slug;
$$;

grant execute on function incrementar_visualizacao_noticia(text) to anon, authenticated;


-- ===== protocolo-candidatura-sequencial.sql =====
-- ESJ — número de candidatura sequencial (ESJ-CA{ano}{sequência})
-- Colar no SQL Editor: https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new
--
-- Antes, o protocolo de cada candidatura era um número aleatório gerado no
-- browser (ex.: ESJ-2026-483920). Passa a ser sequencial por ano lectivo
-- (ex.: ESJ-CA202601, ESJ-CA202602, ... — "CA" de Candidatura), gerado
-- sempre no servidor através da função abaixo, no próprio acto de
-- inscrição — nunca no browser, para duas pessoas a candidatar-se ao mesmo
-- tempo nunca ficarem com o mesmo número (a função faz o incremento dentro
-- de um único UPDATE, que o Postgres serializa automaticamente).

create table if not exists protocolo_candidatura_seq (
  ano_lectivo text primary key,
  proximo int not null default 1
);

alter table protocolo_candidatura_seq enable row level security;
-- Sem políticas para anon/authenticated: só a função abaixo (security
-- definer) lhe mexe — ninguém consegue ler/escrever o contador directamente.

create or replace function proximo_protocolo(ano text)
returns text
language plpgsql
security definer
set search_path = esj
as $$
declare
  seq int;
begin
  insert into protocolo_candidatura_seq (ano_lectivo, proximo)
  values (ano, 2)
  on conflict (ano_lectivo) do update set proximo = protocolo_candidatura_seq.proximo + 1
  returning proximo - 1 into seq;
  return 'ESJ-CA' || ano || lpad(seq::text, 3, '0');
end;
$$;

-- O formulário público de candidatura (sem sessão iniciada) precisa de
-- chamar esta função para obter o número antes de gravar a candidatura.
grant execute on function proximo_protocolo(text) to anon, authenticated;


-- ===== cadeiras-adicionais.sql =====
-- ESJ — Cadeiras adicionais por curso
-- Colar no SQL Editor: https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new
--
-- O catálogo de cadeiras (lib/curriculo.ts) só tem o plano completo de
-- Jornalismo diurno; os outros cursos/regimes têm poucas entradas. Esta
-- tabela permite à secretaria acrescentar cadeiras a qualquer curso a partir
-- da própria interface de gestão, sem precisar de alterar código.

create table if not exists cadeiras_adicionais (
  id uuid primary key default gen_random_uuid(),
  curso text not null check (
    curso in ('jornalismo', 'publicidade-e-marketing', 'relacoes-publicas', 'biblioteconomia-e-documentacao')
  ),
  codigo text not null,
  nome text not null,
  ano int not null check (ano between 1 and 4),
  semestre int not null check (semestre in (1, 2)),
  created_at timestamptz not null default now(),
  unique (curso, codigo)
);

alter table cadeiras_adicionais enable row level security;

drop policy if exists "cadeiras_adicionais_read" on cadeiras_adicionais;
drop policy if exists "cadeiras_adicionais_write" on cadeiras_adicionais;

-- Leitura: qualquer conta autenticada — é só o catálogo de nomes/códigos de
-- cadeiras, não dados sensíveis de ninguém (mesmo critério de turma_estudantes).
create policy "cadeiras_adicionais_read"
  on cadeiras_adicionais for select to authenticated using (true);

-- Sem política de escrita para utilizadores autenticados: acrescentar uma
-- cadeira ao catálogo é acto da secretaria e passa sempre pela rota
-- /api/cadeiras-adicionais, que confirma super-admin e usa a chave de serviço
-- (o mesmo critério de situacao_estudante e docencia_cadeiras) — caso
-- contrário qualquer conta autenticada (incluindo um estudante) poderia
-- inserir cadeiras falsas directamente pela API do Supabase.


-- ===== cadeiras-overrides.sql =====
-- ESJ — Correcções da secretaria às cadeiras do catálogo estático
-- Colar no SQL Editor: https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new
--
-- O catálogo base (lib/curriculo.ts) é código fixo. Esta tabela permite à
-- secretaria, a partir da página "Cadeiras" da Gestão, corrigir o nome/ano/
-- semestre de uma cadeira do catálogo, ou escondê-la (removida = true), sem
-- alterar código. Identificada por curso+codigo — o código nunca é alterado
-- aqui porque é a chave usada em docencia_cadeiras, docencia_materiais e nas
-- notas dos estudantes; mudar o código só é possível nas cadeiras acrescentadas
-- de raiz (tabela cadeiras_adicionais).

create table if not exists cadeiras_overrides (
  id uuid primary key default gen_random_uuid(),
  curso text not null check (
    curso in ('jornalismo', 'publicidade-e-marketing', 'relacoes-publicas', 'biblioteconomia-e-documentacao')
  ),
  codigo text not null,
  nome text,
  ano int check (ano between 1 and 4),
  semestre int check (semestre in (1, 2)),
  removida boolean not null default false,
  created_at timestamptz not null default now(),
  unique (curso, codigo)
);

alter table cadeiras_overrides enable row level security;

drop policy if exists "cadeiras_overrides_read" on cadeiras_overrides;
drop policy if exists "cadeiras_overrides_write" on cadeiras_overrides;

-- Leitura: qualquer conta autenticada — mesmo critério de cadeiras_adicionais.
create policy "cadeiras_overrides_read"
  on cadeiras_overrides for select to authenticated using (true);

-- Sem política de escrita para utilizadores autenticados: editar/esconder uma
-- cadeira do catálogo é acto da secretaria e passa sempre pela rota
-- /api/cadeiras-base, que confirma super-admin e usa a chave de serviço
-- (o mesmo critério de cadeiras_adicionais).


-- ===== calendario-detalhado.sql =====
-- ESJ — Calendário académico detalhado partilhado (gestão ↔ estudante ↔ site)
-- Colar no SQL Editor e Run:
-- https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new

create table if not exists calendario_detalhado (
  id int primary key default 1,
  ano_lectivo text not null default '2026',
  subtitulo text not null default '',
  eventos jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table calendario_detalhado enable row level security;

drop policy if exists "calendario_detalhado_public_read" on calendario_detalhado;
drop policy if exists "calendario_detalhado_auth_write" on calendario_detalhado;

create policy "calendario_detalhado_public_read"
  on calendario_detalhado for select using (true);

create policy "calendario_detalhado_auth_write"
  on calendario_detalhado for all to authenticated using (true) with check (true);

insert into calendario_detalhado (id, ano_lectivo, subtitulo, eventos)
values (1, '2026', 'Calendário Académico Oficial da Escola Superior de Jornalismo', '[]'::jsonb)
on conflict (id) do nothing;


-- ===== biblioteca-cientifica.sql =====
-- ESJ — Biblioteca científica (colar uma vez no SQL Editor e Run)
-- https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new

create table if not exists biblioteca_cientifica (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  titulo text not null,
  curso text not null check (curso in ('JJ', 'PM', 'RP', 'BD')),
  tipo text not null check (
    tipo in ('monografia', 'projecto-experimental', 'relatorio-estagio', 'artigo')
  ),
  ramos text not null default '',
  tutor text not null default '',
  avaliador text not null default '',
  numero_estudante text not null default '',
  ano int not null,
  autores text[] not null default '{}',
  resumo text not null default '',
  ficheiro text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Se a tabela já existia sem estes campos:
alter table biblioteca_cientifica add column if not exists avaliador text not null default '';
alter table biblioteca_cientifica add column if not exists numero_estudante text not null default '';

create index if not exists biblioteca_cientifica_curso_idx on biblioteca_cientifica (curso);
create index if not exists biblioteca_cientifica_tipo_idx on biblioteca_cientifica (tipo);
create index if not exists biblioteca_cientifica_ano_idx on biblioteca_cientifica (ano desc);

alter table biblioteca_cientifica enable row level security;

drop policy if exists "biblioteca_cientifica_public_read" on biblioteca_cientifica;
drop policy if exists "biblioteca_cientifica_auth_write" on biblioteca_cientifica;

create policy "biblioteca_cientifica_public_read"
  on biblioteca_cientifica for select using (true);

create policy "biblioteca_cientifica_auth_write"
  on biblioteca_cientifica for all to authenticated using (true) with check (true);


-- ===== docencia.sql =====
-- ESJ — Docência (colar uma vez no SQL Editor e Run)
-- https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new

create table if not exists docencia_materiais (
  id uuid primary key default gen_random_uuid(),
  curso text not null check (
    curso in ('jornalismo', 'publicidade-e-marketing', 'relacoes-publicas', 'biblioteconomia-e-documentacao')
  ),
  cadeira text not null,
  cadeira_slug text not null,
  tipo text not null check (tipo in ('pauta', 'livro', 'outro')),
  titulo text not null,
  ficheiro text not null,
  autor text,
  autor_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists docencia_materiais_curso_idx on docencia_materiais (curso);
create index if not exists docencia_materiais_cadeira_idx on docencia_materiais (curso, cadeira_slug);

-- Acesso restrito: só contas autenticadas (pessoal da ESJ) leem e escrevem.
-- A página pública /docencia exige sessão iniciada (ver middleware.ts).
-- Leitura, edição e eliminação ficam partilhadas entre o pessoal (mesmo
-- critério dos álbuns/galeria); só a criação exige que o autor seja o
-- próprio utilizador, para não se poder publicar material em nome de outro.
alter table docencia_materiais enable row level security;

drop policy if exists "docencia_materiais_auth_all" on docencia_materiais;
drop policy if exists "docencia_materiais_read" on docencia_materiais;
drop policy if exists "docencia_materiais_insert" on docencia_materiais;
drop policy if exists "docencia_materiais_update" on docencia_materiais;
drop policy if exists "docencia_materiais_delete" on docencia_materiais;

create policy "docencia_materiais_read"
  on docencia_materiais for select to authenticated using (true);

create policy "docencia_materiais_insert"
  on docencia_materiais for insert to authenticated with check (autor_id = auth.uid());

create policy "docencia_materiais_update"
  on docencia_materiais for update to authenticated using (true) with check (true);

create policy "docencia_materiais_delete"
  on docencia_materiais for delete to authenticated using (true);


-- ===== docencia-cadeiras.sql =====
-- ESJ — Cadeiras atribuídas a Docentes (colar uma vez no SQL Editor e Run)
-- https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new

create table if not exists docencia_cadeiras (
  id uuid primary key default gen_random_uuid(),
  docente_id uuid not null references auth.users(id) on delete cascade,
  docente_email text,
  curso text not null check (
    curso in ('jornalismo', 'publicidade-e-marketing', 'relacoes-publicas', 'biblioteconomia-e-documentacao')
  ),
  cadeira_codigo text not null,
  cadeira_nome text not null,
  ano int,
  semestre int,
  created_at timestamptz not null default now(),
  unique (docente_id, curso, cadeira_codigo)
);

-- Turma do docente nesta cadeira (A, B…); vazio quer dizer todas
alter table docencia_cadeiras add column if not exists turma text;
create index if not exists docencia_cadeiras_docente_idx on docencia_cadeiras (docente_id);
create index if not exists docencia_cadeiras_cadeira_idx on docencia_cadeiras (curso, cadeira_codigo);

-- Acesso: cada docente só lê as suas próprias atribuições. A atribuição em
-- si (criar/editar/remover) é feita pela Gestão através da rota
-- /api/docencia-cadeiras, que usa a chave de serviço e exige super-admin
-- (mesmo critério das contas de docente) — por isso não há políticas de
-- escrita para utilizadores autenticados comuns.
alter table docencia_cadeiras enable row level security;

drop policy if exists "docencia_cadeiras_read_own" on docencia_cadeiras;

create policy "docencia_cadeiras_read_own"
  on docencia_cadeiras for select to authenticated using (docente_id = auth.uid());


-- ===== docencia-plano-analitico.sql =====
-- ESJ — Adicionar campo de plano analítico às cadeiras de docência
-- Execute este script no SQL Editor do Supabase para adicionar o campo
-- https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new

-- Adicionar coluna plano_analitico_url à tabela docencia_cadeiras
alter table docencia_cadeiras 
add column if not exists plano_analitico_url text;

-- Criar índice para busca por cadeira com plano analítico
create index if not exists docencia_cadeiras_plano_idx 
on docencia_cadeiras (curso, cadeira_codigo) 
where plano_analitico_url is not null;


-- ===== eventos-esj.sql =====
-- Eventos editoriais ESJ (cartaz A4 → arquivo → página)
-- Correr no SQL Editor do Supabase se a tabela ainda não existir.

create table if not exists eventos_esj (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  tipo text not null check (tipo in ('conferencia', 'semana', 'coloquio')),
  titulo text not null,
  resumo text not null default '',
  descricao text not null default '',
  cartaz_url text not null,
  data_inicio date not null,
  data_fim date,
  hora text not null default '',
  local text not null default '',
  convidado text not null default '',
  oradores text not null default '',
  programa jsonb not null default '[]'::jsonb,
  galeria_urls jsonb not null default '[]'::jsonb,
  documentos jsonb not null default '[]'::jsonb,
  inscricao_url text not null default '',
  estado text not null default 'proximo' check (estado in ('proximo', 'realizado')),
  publicado boolean not null default true,
  created_by text,
  created_by_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists eventos_esj_tipo_idx on eventos_esj (tipo);
create index if not exists eventos_esj_data_idx on eventos_esj (data_inicio desc);
create index if not exists eventos_esj_estado_idx on eventos_esj (estado);

alter table eventos_esj enable row level security;

drop policy if exists "eventos_esj_public_read" on eventos_esj;
drop policy if exists "eventos_esj_auth_write" on eventos_esj;

create policy "eventos_esj_public_read"
  on eventos_esj for select using (publicado = true);

create policy "eventos_esj_auth_write"
  on eventos_esj for all to authenticated using (true) with check (true);


-- ===== pauta-admissao.sql =====
-- ESJ — pauta de admissão e filtros de inscrição
-- Colar no SQL Editor: https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new
-- Corre só este ficheiro se o schema principal já estiver instalado.

alter table inscricoes add column if not exists nivel text not null default 'Licenciatura';

create table if not exists pauta_admissao (
  id uuid primary key default gen_random_uuid(),
  ano_lectivo text not null default '2026',
  nivel text not null default 'Licenciatura',
  curso text not null,
  regime text not null,
  apelido text not null,
  nome text not null,
  nota_portugues numeric(5,2) not null,
  nota_historia numeric(5,2) not null,
  publicado boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists pauta_admissao_filtro_idx
  on pauta_admissao (ano_lectivo, nivel, curso, regime, publicado);

alter table pauta_admissao enable row level security;

drop policy if exists "pauta_public_read" on pauta_admissao;
drop policy if exists "pauta_auth_write" on pauta_admissao;

create policy "pauta_public_read" on pauta_admissao
  for select using (publicado = true);

create policy "pauta_auth_write" on pauta_admissao
  for all to authenticated using (true) with check (true);

-- Sem seed de demonstração: a pauta só se preenche a partir de candidaturas
-- reais, lançadas em Candidaturas → "Lançar resultado" (ver
-- candidatura-pauta-numeracao.sql). Este ficheiro criava sempre, na
-- primeira instalação, um lote de "estudantes" inventados sem nenhuma
-- candidatura por trás — apareciam como reais na pauta pública e na pauta
-- do painel. Removido de propósito.


-- ===== situacao-estudante.sql =====
-- ESJ — situação do estudante (confirmação manual da secretaria)
-- Colar no SQL Editor: https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new
-- Corre só este ficheiro se o schema principal já estiver instalado.

create table if not exists situacao_estudante (
  id uuid primary key default gen_random_uuid(),
  numero_estudante text not null unique,
  nome text not null,
  curso text,
  regime text,
  regularizado boolean not null default false,
  observacao text,
  updated_at timestamptz not null default now(),
  updated_by text
);

create index if not exists situacao_estudante_numero_idx
  on situacao_estudante (numero_estudante);

alter table situacao_estudante enable row level security;

drop policy if exists "situacao_auth_read" on situacao_estudante;
drop policy if exists "situacao_auth_write" on situacao_estudante;

-- Só quem tem sessão iniciada (estudante ou secretaria) pode ler.
create policy "situacao_auth_read" on situacao_estudante
  for select to authenticated using (true);

-- Sem política de escrita para utilizadores autenticados: confirmar/editar a
-- situação de um estudante é acto da secretaria e passa sempre pela rota
-- /api/situacao-estudante, que confirma super-admin e usa a chave de serviço
-- (o mesmo critério de docencia_cadeiras) — caso contrário qualquer conta
-- autenticada (incluindo um estudante) poderia marcar-se a si própria como
-- regularizada directamente pela API do Supabase.


-- ===== matricula-estado.sql =====
-- ESJ — estado da matrícula (Activo / Trancado / Desistiu)
-- Colar no SQL Editor: https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new
-- Corre só este ficheiro se situacao-estudante.sql já estiver instalado.
--
-- Trancado: mantém o número reservado, à espera do regresso do estudante.
-- Desistiu: o número sai da turma activa mas fica arquivado — nunca é
-- reatribuído a outra pessoa (um número de estudante, uma vez comunicado a
-- alguém, nunca volta a circular — mesmo critério já usado na numeração de
-- admissão).

alter table situacao_estudante
  add column if not exists matricula_estado text not null default 'activo'
  check (matricula_estado in ('activo', 'trancado', 'desistiu'));

create index if not exists situacao_estudante_matricula_idx
  on situacao_estudante (matricula_estado);


-- ===== turma-estudantes.sql =====
-- ESJ — Turma (lista real de estudantes por curso/regime/ano)
-- Colar no SQL Editor: https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new
--
-- Resolve a falta de uma "lista de matrícula": o docente, ao lançar notas
-- numa cadeira, passa a ver logo os estudantes reais dessa turma (curso +
-- regime + ano), em vez de ter de os pesquisar um a um às cegas. Vem da
-- lista real da turma de Jornalismo 1º Ano (Sala 1 Laboral e Pós-Laboral).
-- Só entram aqui as linhas com número de estudante legível no documento —
-- linhas sem número não foram inventadas.

create table if not exists turma_estudantes (
  id uuid primary key default gen_random_uuid(),
  numero_estudante text not null,
  nome text not null,
  curso text not null check (
    curso in ('jornalismo', 'publicidade-e-marketing', 'relacoes-publicas', 'biblioteconomia-e-documentacao')
  ),
  regime text not null check (regime in ('diurno', 'pos-laboral')),
  ano int not null,
  created_at timestamptz not null default now(),
  unique (numero_estudante, curso)
);

create index if not exists turma_estudantes_turma_idx on turma_estudantes (curso, regime, ano);

alter table turma_estudantes enable row level security;

drop policy if exists "turma_estudantes_read" on turma_estudantes;
drop policy if exists "turma_estudantes_write" on turma_estudantes;
drop policy if exists "turma_estudantes_insert_self" on turma_estudantes;
drop policy if exists "turma_estudantes_update_self" on turma_estudantes;

-- Leitura: qualquer conta autenticada (docente/secretaria) — é só a lista de
-- nomes/números da turma, não dados sensíveis de cada estudante.
create policy "turma_estudantes_read"
  on turma_estudantes for select to authenticated using (true);

-- Sem política de escrita para "authenticated": todas as escritas (o
-- auto-registo público a juntar-se à turma real, e a gestão pela secretaria)
-- passam pela chave de serviço em /api/registo-estudante e
-- /api/estudantes-contas, nunca directamente do browser.
--
-- Já existiu aqui uma política "self" que comparava numero_estudante com
-- auth.jwt() -> 'user_metadata' ->> 'numero_estudante' — foi removida porque
-- user_metadata é editável pelo próprio utilizador (supabase.auth.updateUser),
-- logo qualquer conta autenticada podia declarar-se com o número de outro
-- estudante e reescrever a linha dele. A identidade autoritativa agora vive
-- em app_metadata (só a chave de serviço escreve), verificada em
-- /api/registo-estudante antes de qualquer upsert.

insert into turma_estudantes (numero_estudante, nome, curso, regime, ano)
select * from (values
  -- Jornalismo · 1º Ano · Diurno (Sala 1 — Laboral)
  ('20210101MP', 'Miguel Rafael Albino', 'jornalismo', 'diurno', 1),
  ('20210102MP', 'Flora Mário Aly', 'jornalismo', 'diurno', 1),
  ('20210103MP', 'Siete José Fernando Chirindze', 'jornalismo', 'diurno', 1),
  ('20210104MP', 'Edvige Ana Sidónio Chissumba', 'jornalismo', 'diurno', 1),
  ('20210105MP', 'Shilde Reginalda Chivambo', 'jornalismo', 'diurno', 1),
  ('20210106MP', 'Líria Salva Cumbane', 'jornalismo', 'diurno', 1),
  ('20210107MP', 'Marlene Absalão Dimande', 'jornalismo', 'diurno', 1),
  ('20210108MP', 'Neusa de Lurdes Dimas', 'jornalismo', 'diurno', 1),
  ('20210109MP', 'Marlene Américo Feliciano', 'jornalismo', 'diurno', 1),
  ('20210110MP', 'Nekicha Vasco Felisberto', 'jornalismo', 'diurno', 1),
  ('20210111MP', 'Elda Paulo Guambe', 'jornalismo', 'diurno', 1),
  ('20210112MP', 'Vallone de Menezes Guambe', 'jornalismo', 'diurno', 1),
  ('20210113MP', 'Maria Isabel', 'jornalismo', 'diurno', 1),
  ('20210114MP', 'Sérgio Lázaro Jairosse', 'jornalismo', 'diurno', 1),
  ('20210115MP', 'Anabele Rafael Langa', 'jornalismo', 'diurno', 1),
  ('20210116MP', 'Maria Petrosse Magumezule', 'jornalismo', 'diurno', 1),
  ('20210117MP', 'Carla Tiago Mahumane', 'jornalismo', 'diurno', 1),
  ('20210118MP', 'Milagrosa Efraime Manhique', 'jornalismo', 'diurno', 1),
  ('20210119MP', 'Sara Guidione Mathe', 'jornalismo', 'diurno', 1),
  ('20210120MP', 'Goi José Matola', 'jornalismo', 'diurno', 1),
  ('20210121MP', 'Elton Esmeralda Mauricio', 'jornalismo', 'diurno', 1),
  ('20210122MP', 'Cristine Israel Devs Mavie', 'jornalismo', 'diurno', 1),
  ('20210123MP', 'Vidilina Estevão Muadua', 'jornalismo', 'diurno', 1),
  ('20210124MP', 'Luísa João Muhambe', 'jornalismo', 'diurno', 1),
  ('20210125MP', 'Lucrêcia Gilberto Bene Mulando', 'jornalismo', 'diurno', 1),
  ('20210126MP', 'Regina Olívia Naete', 'jornalismo', 'diurno', 1),
  ('20210127MP', 'Tanêa Horácio Nhachengo', 'jornalismo', 'diurno', 1),
  ('20210128MP', 'Jaime Romão Nhamatate', 'jornalismo', 'diurno', 1),
  ('20210129MP', 'Fernanda Timóteo Nhamundze', 'jornalismo', 'diurno', 1),
  ('20210130MP', 'Fraléria Frazeldo Nhantumbo', 'jornalismo', 'diurno', 1),
  ('20210131MP', 'Carmínia Artur Nhassavele', 'jornalismo', 'diurno', 1),
  ('20210132MP', 'Lily John Nhauche', 'jornalismo', 'diurno', 1),
  ('20210133MP', 'Emília Antunes Pedro', 'jornalismo', 'diurno', 1),
  ('20210134MP', 'Dario Abel Xavier Samuel', 'jornalismo', 'diurno', 1),
  ('20210135MP', 'Faiza Azélio Simango', 'jornalismo', 'diurno', 1),
  ('20210136MP', 'Zinaid Nilza Tamele', 'jornalismo', 'diurno', 1),
  ('20210137MP', 'Rafael André Thovele', 'jornalismo', 'diurno', 1),
  ('20210138MP', 'Sheila Filomena Joaquim Tovele', 'jornalismo', 'diurno', 1),
  ('20210139MP', 'Ligio António Ugembe', 'jornalismo', 'diurno', 1),
  ('20210140MP', 'Alfredo Vasco Umbisse', 'jornalismo', 'diurno', 1),
  ('20210141MP', 'Ferdinado Vinagre Maria', 'jornalismo', 'diurno', 1),
  ('20210142MP', 'Ofélia António Alfaiate Arijuane', 'jornalismo', 'diurno', 1),
  ('20210143MP', 'Francisco Joaquim', 'jornalismo', 'diurno', 1),
  ('20210144MP', 'Saugira Manuel Lumbela', 'jornalismo', 'diurno', 1),
  ('20210145MP', 'Marcia Regina José Massingue', 'jornalismo', 'diurno', 1),
  ('20210446MP', 'Salmina Ezequiel Fulane', 'jornalismo', 'diurno', 1),
  ('20210447MP', 'Malaika Nacilia Jamaldine', 'jornalismo', 'diurno', 1),
  ('20130124MP', 'José Alfredo Cone', 'jornalismo', 'diurno', 1),
  ('20200136MP', 'Cristina Jonas Tembe', 'jornalismo', 'diurno', 1),
  ('20200118MP', 'Samantha César Mavume', 'jornalismo', 'diurno', 1),
  ('20200109MP', 'Castigo Júlio Júlio', 'jornalismo', 'diurno', 1),
  ('20170113MP', 'Amélia da Costa Mpfumo', 'jornalismo', 'diurno', 1),
  ('20190135MP', 'Sarifa Daúto Ussumane Ismael', 'jornalismo', 'diurno', 1),
  ('20180102MP', 'Elica Olimpio Cumbane', 'jornalismo', 'diurno', 1),
  ('20190147MP', 'Silvano Silvestre Chamo', 'jornalismo', 'diurno', 1),

  -- Jornalismo · 1º Ano · Pós-laboral (Sala 1 — Pós-Laboral)
  ('20210151MP', 'Deolindo Pedro P. da Costa Brites', 'jornalismo', 'pos-laboral', 1),
  ('20210152MP', 'Vanessa Sérgio Chiango', 'jornalismo', 'pos-laboral', 1),
  ('20210153MP', 'Sarifa João Chirindza', 'jornalismo', 'pos-laboral', 1),
  ('20210154MP', 'Erica Andrade Cumabane', 'jornalismo', 'pos-laboral', 1),
  ('20210155MP', 'Danilo Carlos Fumo', 'jornalismo', 'pos-laboral', 1),
  ('20210156MP', 'Rosalina da Isaura Joao', 'jornalismo', 'pos-laboral', 1),
  ('20210158MP', 'Daçalina Nelson Machava', 'jornalismo', 'pos-laboral', 1),
  ('20210159MP', 'Naudia Carolina Malate', 'jornalismo', 'pos-laboral', 1),
  ('20210160MP', 'Octavio Samuel Matusse', 'jornalismo', 'pos-laboral', 1),
  ('20210161MP', 'Biute Benedito Mavie', 'jornalismo', 'pos-laboral', 1),
  ('20210162MP', 'Isabel Bartolomeu Mawelele', 'jornalismo', 'pos-laboral', 1),
  ('20210163MP', 'Tomás João Mitema', 'jornalismo', 'pos-laboral', 1),
  ('20210164MP', 'Edson dos Santos Nhamposse', 'jornalismo', 'pos-laboral', 1),
  ('20210165MP', 'Hélia David Nhanengue', 'jornalismo', 'pos-laboral', 1),
  ('20210166MP', 'Hamilton Boavida Simbine', 'jornalismo', 'pos-laboral', 1),
  ('20210167MP', 'Elsa Henrique Siquice', 'jornalismo', 'pos-laboral', 1),
  ('20210168MP', 'Alberto Laurinda Sousa', 'jornalismo', 'pos-laboral', 1),
  ('20210169MP', 'Deolinda Salva Tamele', 'jornalismo', 'pos-laboral', 1),
  ('20210170MP', 'Elisa Abel Tcheco', 'jornalismo', 'pos-laboral', 1),
  ('20210171MP', 'Menalda Rui Tonela', 'jornalismo', 'pos-laboral', 1),
  ('20210172MP', 'Elisa Firmito Zombene', 'jornalismo', 'pos-laboral', 1),
  ('20210173MP', 'Márcia Vasco Umbisse', 'jornalismo', 'pos-laboral', 1),
  ('20210174MP', 'Jéssica Elisabeth Lapone', 'jornalismo', 'pos-laboral', 1),
  ('20210175MP', 'Liliana Lucrécia Mabunda', 'jornalismo', 'pos-laboral', 1),
  ('20210176MP', 'Laurinda Emilsa Félix Bila', 'jornalismo', 'pos-laboral', 1),
  ('20210177MP', 'Maria Cacilda Chelene', 'jornalismo', 'pos-laboral', 1),
  ('20210178MP', 'Chailete Carlos Paulo', 'jornalismo', 'pos-laboral', 1),
  ('20210179MP', 'Linda Custódio Timba', 'jornalismo', 'pos-laboral', 1),
  ('20210180MP', 'Alda Samuel Manganhe', 'jornalismo', 'pos-laboral', 1),
  ('20210181MP', 'Percia Da Jes. Cristovão Sortino', 'jornalismo', 'pos-laboral', 1),
  ('20210182MP', 'Emilio Higino Albuquerque Cossa', 'jornalismo', 'pos-laboral', 1),
  ('20210183MP', 'Albertina Julio Manjate', 'jornalismo', 'pos-laboral', 1),
  ('20200189MP', 'Nilza Simião Nharrave', 'jornalismo', 'pos-laboral', 1),
  ('20200155MP', 'Camila Erasmo Carangueza', 'jornalismo', 'pos-laboral', 1),
  ('20200182MP', 'Celina António Tembe', 'jornalismo', 'pos-laboral', 1),
  ('20190160MP', 'Camila Marcos Machiana', 'jornalismo', 'pos-laboral', 1),
  ('20180126MP', 'Camila Deyse Pedro Dauto', 'jornalismo', 'pos-laboral', 1),
  ('20180134MP', 'Zélia Salvador Chilamangane', 'jornalismo', 'pos-laboral', 1)
) as t(numero_estudante, nome, curso, regime, ano)
on conflict (numero_estudante, curso) do nothing;


-- ===== estudantes-notas.sql =====
-- ESJ — Notas dos Estudantes por Cadeira (colar uma vez no SQL Editor e Run)
-- https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new

create table if not exists estudantes_notas (
  id uuid primary key default gen_random_uuid(),
  estudante_id uuid not null references auth.users(id) on delete cascade,
  numero_estudante text not null,
  nome_estudante text not null,
  curso text not null check (
    curso in ('jornalismo', 'publicidade-e-marketing', 'relacoes-publicas', 'biblioteconomia-e-documentacao')
  ),
  cadeira_codigo text not null,
  cadeira_nome text not null,
  ano int not null,
  semestre int not null,
  teste1 numeric(4,1),
  teste2 numeric(4,1),
  trabalho numeric(4,1),
  exame_normal numeric(4,1),
  media_final numeric(4,1),
  resultado text not null default 'Em Frequência' check (
    resultado in ('Dispensado', 'Admitido', 'Recorrência', 'Aprovado', 'Em Frequência', 'Reprovado', 'Excluído')
  ),
  docente_id uuid references auth.users(id),
  docente_nome text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (estudante_id, curso, cadeira_codigo)
);

create index if not exists estudantes_notas_estudante_idx on estudantes_notas (estudante_id);
create index if not exists estudantes_notas_cadeira_idx on estudantes_notas (curso, cadeira_codigo);

-- Leitura: uma pauta é, por natureza, um documento público afixado para toda
-- a turma (tal como docencia_materiais) — qualquer conta autenticada pode
-- ler, incluindo colegas de turma pelo nome. A escrita (lançar/editar nota)
-- passa sempre pela rota /api/docencia-notas, que confirma que quem chama é
-- super-admin OU um docente com a cadeira atribuída em docencia_cadeiras —
-- por isso não há políticas de escrita para utilizadores autenticados comuns.
alter table estudantes_notas enable row level security;

drop policy if exists "estudantes_notas_read" on estudantes_notas;

create policy "estudantes_notas_read"
  on estudantes_notas for select to authenticated using (true);


-- ===== estudantes-notas-colunas-em-falta.sql =====
-- ESJ — Colunas em falta em estudantes_notas (pauta pública em /pautas)
-- Colar no SQL Editor: https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new
-- Corre só este ficheiro se estudantes-notas.sql já estiver instalado.
--
-- lib/notas.ts já espera estas colunas (regime para o filtro Diurno/
-- Pós-laboral, publicado para decidir o que aparece em /pautas, trabalho2/
-- participacao/exame_recorrencia para o cálculo da Nota de Frequência), mas
-- a tabela real nunca as teve — a pauta pública falhava silenciosamente
-- (erro de coluna inexistente, engolido pelo catch de "tabela em falta").
--
-- Sem passo de aprovação: a nota fica publicada assim que o docente a
-- lança (ver publicado: true em /api/docencia-notas).

alter table estudantes_notas
  add column if not exists regime text not null default 'diurno' check (regime in ('diurno', 'pos-laboral')),
  add column if not exists trabalho2 numeric(4,1),
  add column if not exists participacao numeric(4,1),
  add column if not exists exame_recorrencia numeric(4,1),
  add column if not exists publicado boolean not null default true;

create index if not exists estudantes_notas_publicado_idx
  on estudantes_notas (curso, cadeira_codigo, regime, publicado);

-- Leitura pública (sem sessão) só quando publicado=true — a policy
-- "estudantes_notas_read" já existente cobre "authenticated" (docente,
-- estudante, secretaria veem tudo); esta cobre visitantes sem sessão, que é
-- quem realmente acede a /pautas.
drop policy if exists "estudantes_notas_public_read" on estudantes_notas;
create policy "estudantes_notas_public_read"
  on estudantes_notas for select using (publicado = true);


-- ===== estudantes-notas-tipo-pauta.sql =====
-- ESJ — Adicionar campo tipo_pauta à tabela estudantes_notas
-- Execute este script no SQL Editor do Supabase para adicionar o campo
-- https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new

-- Adicionar coluna tipo_pauta à tabela estudantes_notas
alter table estudantes_notas 
add column if not exists tipo_pauta text not null default 'frequencia';

-- Adicionar restrição para garantir que tipo_pauta seja um dos valores válidos
alter table estudantes_notas 
drop constraint if exists estudantes_notas_tipo_pauta_check;

alter table estudantes_notas 
add constraint estudantes_notas_tipo_pauta_check 
check (tipo_pauta in ('admissao', 'frequencia', 'semestral', 'exame_final'));

-- Criar índice para busca por tipo de pauta
create index if not exists estudantes_notas_tipo_pauta_idx 
on estudantes_notas (tipo_pauta);

-- Criar índice composto para busca por cadeira e tipo de pauta
create index if not exists estudantes_notas_cadeira_tipo_idx 
on estudantes_notas (curso, cadeira_codigo, tipo_pauta);


-- ===== candidatura-pauta-numeracao.sql =====
-- ESJ — ligação candidatura → pauta de admissão + numeração automática de estudantes
-- Colar no SQL Editor: https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new
-- Corre só este ficheiro se pauta-admissao.sql e turma-estudantes.sql já estiverem instalados.
--
-- Objectivo: a secretaria lança as notas do exame de admissão directamente a
-- partir da lista de Candidaturas (sem reescrever nome/curso, que já vêm da
-- candidatura), e a pauta electrónica em /resultados passa a preencher-se
-- sozinha a partir daí. Quando o candidato é admitido, a conta de estudante
-- é criada com um único clique, com o número de estudante gerado
-- automaticamente (nunca mais digitado à mão, um por um).

alter table pauta_admissao
  add column if not exists candidatura_protocolo text references inscricoes(protocolo) on delete set null;

create index if not exists pauta_admissao_protocolo_idx
  on pauta_admissao (candidatura_protocolo);

-- Regista qual candidatura deu origem a cada estudante da turma — evita
-- criar a conta duas vezes para o mesmo candidato.
alter table turma_estudantes
  add column if not exists candidatura_protocolo text references inscricoes(protocolo) on delete set null;

create index if not exists turma_estudantes_protocolo_idx
  on turma_estudantes (candidatura_protocolo);

-- Contador do PRÓXIMO número de estudante, por curso + regime. A secretaria
-- digita o número inicial UMA única vez (ex.: 20260001MP); a partir daí o
-- sistema gera os seguintes sozinho — incrementa a última sequência de
-- dígitos e mantém o resto do formato (ex.: 20260002MP, 20260003MP...).
create table if not exists numeracao_estudantes (
  curso text not null check (
    curso in ('jornalismo', 'publicidade-e-marketing', 'relacoes-publicas', 'biblioteconomia-e-documentacao')
  ),
  regime text not null check (regime in ('diurno', 'pos-laboral')),
  proximo_numero text not null,
  updated_at timestamptz not null default now(),
  primary key (curso, regime)
);

alter table numeracao_estudantes enable row level security;
-- Sem políticas para "authenticated": tal como turma_estudantes, todas as
-- leituras/escritas passam pela chave de serviço em
-- /api/numeracao-estudantes, nunca directamente do browser.


-- ===== candidaturas-ano-lectivo.sql =====
-- ESJ — candidatura por ano lectivo (Candidatura 2026, 2027, ...)
-- Colar no SQL Editor: https://supabase.com/dashboard/project/tsozqadxoujocwxqxorg/sql/new
-- Corre depois de candidatura-pauta-numeracao.sql.
--
-- Cada candidatura passa a levar o ano lectivo em que entrou (ex.: 2026),
-- para a lista de Candidaturas poder separar o ciclo actual dos anteriores
-- num selector junto ao título, sem apagar nada. E a numeração de
-- estudantes passa a ter o seu próprio contador por ano lectivo
-- (curso + regime + ano) — assim, ao virar de ano, o número inicial de
-- cada curso/regime começa limpo, sem se misturar com a sequência do ano
-- anterior.

alter table inscricoes
  add column if not exists ano_lectivo text not null default '2026';

create index if not exists inscricoes_ano_lectivo_idx on inscricoes (ano_lectivo);

alter table numeracao_estudantes
  add column if not exists ano_lectivo text not null default '2026';

alter table numeracao_estudantes drop constraint if exists numeracao_estudantes_pkey;
alter table numeracao_estudantes add primary key (curso, regime, ano_lectivo);


-- ===== exame-salas.sql =====
-- ESJ — escola, júri e sala do exame de admissão de cada candidato
-- Colar no SQL Editor do Supabase e carregar Run.
create table if not exists exame_salas (
  protocolo text primary key,
  ano_lectivo text not null,
  nome text not null,
  curso text,
  regime text,
  escola text not null,
  juri text not null,
  sala text not null,
  updated_at timestamptz not null default now()
);

alter table exame_salas enable row level security;

-- Pauta pública (sem telefone, e-mail nem BI). Escrita só pela rota
-- /api/exame-salas, com a chave de serviço.
drop policy if exists "exame_salas_public_read" on exame_salas;
create policy "exame_salas_public_read" on exame_salas for select using (true);


-- ===== pedidos-turma.sql =====
-- Pedidos de quem se regista como estudante: só ficam ligados a um número
-- (e à turma) depois de a secretaria aprovar. Sem políticas RLS: só as rotas
-- do servidor (chave de serviço) lhes tocam.
create table if not exists pedidos_turma (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  numero_estudante text not null,
  nome text not null,
  curso text not null,
  regime text not null,
  ano int not null default 1,
  estado text not null default 'pendente' check (estado in ('pendente', 'recusado')),
  criado_em timestamptz not null default now()
);
alter table pedidos_turma enable row level security;


-- ===== Segurança: as contas são partilhadas por todos os sites =====
-- «authenticated» inclui utilizadores de outros sites, por isso as políticas
-- acima são substituídas por estas, que exigem um papel ESJ em app_metadata.
do $$
declare p record;
begin
  for p in select schemaname, tablename, policyname from pg_policies
           where schemaname = 'esj' or (schemaname = 'storage' and policyname like 'esj\_%') loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
  for p in select tablename from pg_tables where schemaname = 'esj' loop
    execute format('alter table esj.%I enable row level security', p.tablename);
  end loop;
end $$;

create or replace function esj.papel() returns text language sql stable as
$$ select coalesce(auth.jwt() -> 'app_metadata' ->> 'esj_role', '') $$;
create or replace function esj.e_admin() returns boolean language sql stable as
$$ select esj.papel() = 'administrador' $$;
create or replace function esj.e_equipa() returns boolean language sql stable as
$$ select esj.papel() in ('administrador', 'docente') $$;
create or replace function esj.numero() returns text language sql stable as
$$ select upper(coalesce(auth.jwt() -> 'app_metadata' ->> 'esj_numero_estudante', '')) $$;

-- Pauta da turma: só a turma do próprio e, no pós-laboral, sem dívida.
create or replace function esj.pode_ver_pauta(c text, r text) returns boolean
language sql stable security definer set search_path = esj as
$$
  select exists (select 1 from turma_estudantes t
                 where upper(t.numero_estudante) = esj.numero() and t.curso = c and t.regime = r)
     and not (r = 'pos-laboral' and exists (select 1 from situacao_estudante s
                 where upper(s.numero_estudante) = esj.numero() and not s.regularizado))
$$;

-- Conteúdos do site: leitura pública, escrita só da administração
do $$
declare t text;
begin
  foreach t in array array['publicacoes','livros','videos','editais','calendario_academico','calendario_detalhado',
                           'biblioteca_cientifica','media_details','folha_academica','exame_salas'] loop
    execute format('create policy ler on esj.%I for select using (true)', t);
  end loop;
  for t in select tablename from pg_tables where schemaname = 'esj'
           and tablename not in ('protocolo_candidatura_seq','numeracao_estudantes','estudantes_notas','pedidos_turma') loop
    execute format('create policy gerir on esj.%I for all to authenticated using (esj.e_admin()) with check (esj.e_admin())', t);
  end loop;
end $$;

create policy ler on esj.noticias for select using (coalesce(estado, 'publicado') = 'publicado');
create policy ler on esj.eventos_esj for select using (publicado = true);
create policy ler on esj.pauta_admissao for select using (publicado = true);
create policy enviar on esj.inscricoes for insert with check (true);
create policy enviar on esj.newsletter for insert with check (true);
create policy enviar on esj.contactos for insert with check (true);
create policy ler on esj.cadeiras_adicionais for select to authenticated using (esj.papel() <> '');
create policy ler on esj.cadeiras_overrides for select to authenticated using (esj.papel() <> '');
create policy ler on esj.docencia_cadeiras for select to authenticated using (docente_id = auth.uid());
create policy ler on esj.docencia_materiais for select to authenticated using (esj.papel() <> '');
create policy publicar on esj.docencia_materiais for insert to authenticated
  with check (esj.e_equipa() and autor_id = auth.uid());
create policy editar on esj.docencia_materiais for update to authenticated
  using (esj.e_equipa() and autor_id = auth.uid()) with check (autor_id = auth.uid());
create policy apagar on esj.docencia_materiais for delete to authenticated
  using (esj.e_equipa() and autor_id = auth.uid());
create policy ler on esj.turma_estudantes for select to authenticated
  using (esj.e_equipa() or upper(numero_estudante) = esj.numero());
create policy ler on esj.situacao_estudante for select to authenticated
  using (upper(numero_estudante) = esj.numero());
create policy ler on esj.estudantes_notas for select to authenticated
  using (esj.e_equipa()
    or (estudante_id = auth.uid() and not (regime = 'pos-laboral' and exists (
          select 1 from esj.situacao_estudante s
          where upper(s.numero_estudante) = esj.numero() and not s.regularizado)))
    or (publicado and esj.pode_ver_pauta(curso, regime)));

create policy esj_media_public_read on storage.objects for select using (bucket_id = 'esj-media');
create policy esj_media_write on storage.objects for insert to authenticated
  with check (bucket_id = 'esj-media' and esj.e_equipa());
create policy esj_media_update on storage.objects for update to authenticated
  using (bucket_id = 'esj-media' and esj.e_equipa());
create policy esj_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'esj-media' and esj.e_equipa());
create policy esj_inscricoes_insert on storage.objects for insert with check (bucket_id = 'esj-inscricoes');
create policy esj_inscricoes_read on storage.objects for select to authenticated
  using (bucket_id = 'esj-inscricoes' and esj.e_admin());

-- Mesmos privilégios que o esquema «basededados» (a protecção é o RLS acima)
grant usage on schema esj to anon, authenticated, service_role;
grant all on all tables in schema esj to anon, authenticated, service_role;
grant all on all sequences in schema esj to anon, authenticated, service_role;
grant all on all functions in schema esj to anon, authenticated, service_role;
alter default privileges in schema esj grant all on tables to anon, authenticated, service_role;
alter default privileges in schema esj grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema esj grant all on functions to anon, authenticated, service_role;

do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'esj' and tablename = 'estudantes_notas') then
    alter publication supabase_realtime add table esj.estudantes_notas;
  end if;
end $$;

-- Expor na API: acrescentar «esj» à lista existente, sem reescrever nem reiniciar nada
do $$
declare actual text;
begin
  select substr(c, length('pgrst.db_schemas=') + 1) into actual
  from pg_roles r, unnest(r.rolconfig) c
  where r.rolname = 'authenticator' and c like 'pgrst.db_schemas=%';
  if actual is null then raise exception 'pgrst.db_schemas não encontrado'; end if;
  if 'esj' <> all (string_to_array(replace(actual, ' ', ''), ',')) then
    execute format('alter role authenticator set pgrst.db_schemas = %L', actual || ', esj');
  end if;
end $$;
notify pgrst, 'reload config';
notify pgrst, 'reload schema';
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

-- ESJ — Campos do painel de notícias (categorias, destaque, legenda da foto e recorte)
alter table noticias add column if not exists categorias text[] not null default '{}';
alter table noticias add column if not exists destaque boolean not null default true;
alter table noticias add column if not exists legenda text not null default '';
alter table noticias add column if not exists recorte jsonb;

commit;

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

-- Inscrições em eventos: grava só a rota /api/eventos-inscricao (chave de serviço); lê a administração
create table if not exists esj.inscricoes_eventos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('conferencia', 'semana', 'coloquio')),
  evento text not null,
  nome text not null,
  email text not null,
  telefone text not null,
  categoria text not null,
  modalidade text not null,
  created_at timestamptz not null default now(),
  unique (evento, email)
);
alter table esj.inscricoes_eventos enable row level security;
drop policy if exists gerir on esj.inscricoes_eventos;
create policy gerir on esj.inscricoes_eventos for all to authenticated using (esj.e_admin()) with check (esj.e_admin());
revoke all on esj.inscricoes_eventos from anon;
grant all on esj.inscricoes_eventos to authenticated, service_role;
notify pgrst, 'reload schema';
