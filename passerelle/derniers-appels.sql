-- Les derniers appels reçus par la passerelle : la clé, le modèle, les jetons. Aucun contenu.
select to_char("startTime", 'HH24:MI:SS') as heure_utc,
       metadata::json ->> 'user_api_key_alias' as cle,
       model_group as modele,
       prompt_tokens as jetons_lus,
       completion_tokens as jetons_ecrits
from "LiteLLM_SpendLogs"
order by "startTime" desc
limit 5;
