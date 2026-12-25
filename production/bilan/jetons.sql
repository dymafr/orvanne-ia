-- Les dernières 24 heures dans le journal de la passerelle : les appels et les jetons de chaque clé. Aucun contenu.
select metadata::json ->> 'user_api_key_alias' as cle,
       count(*) as appels,
       sum(prompt_tokens) as jetons_lus,
       sum(completion_tokens) as jetons_ecrits
from "LiteLLM_SpendLogs"
where status = 'success'
  and "startTime" > (now() at time zone 'utc') - interval '24 hours'
group by 1
order by 1;
