-- Correr SÓ depois de publicar o site: passa as capas e o cartaz para os ficheiros WebP
-- As notícias ficam em JPG porque o Instagram só aceita JPEG
begin;
update esj.livros set image = regexp_replace(image, '\.jpg$', '.webp')
  where image in ('/livro-experiencias.jpg', '/livro-infovula.jpg', '/livro-noivas.jpg');
update esj.publicacoes set image = regexp_replace(image, '\.jpg$', '.webp')
  where image in ('/livro-infovula.jpg', '/Sala de conferencias.jpg');
update esj.eventos_esj set cartaz_url = '/Cnderencias.webp' where cartaz_url = '/Cnderencias.jpg';
commit;
