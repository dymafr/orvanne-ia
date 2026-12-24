-- Les derniers documents déposés dans le chat, puis le début de leurs passages. À la racine du dépôt :
--   docker compose exec -T chat-base psql -U chat -d chat < passerelle/documents.sql
select f.filename as fichier, u.name as compte, to_char(to_timestamp(f.created_at), 'DD/MM/YYYY') as depuis
from file f
left join "user" u on u.id = f.user_id
order by f.created_at desc
limit 5;

select f.filename as fichier, left(replace(p.text, E'\n', ' '), 80) as passage
from document_chunk p
join file f on p.collection_name = 'file-' || f.id
order by f.created_at desc
limit 5;
