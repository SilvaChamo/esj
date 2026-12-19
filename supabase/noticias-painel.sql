-- ESJ — Campos do painel de notícias (categorias, destaque, legenda da foto e recorte)
alter table noticias add column if not exists categorias text[] not null default '{}';
alter table noticias add column if not exists destaque boolean not null default true;
alter table noticias add column if not exists legenda text not null default '';
alter table noticias add column if not exists recorte jsonb;
