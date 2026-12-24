-- Les échanges jugés incomplets, du plus ancien au plus récent. À lancer avec psql -q : une colonne par ligne (\gx).
\pset xheader_width column
SELECT adherent, question, reponse, outils, commentaire
FROM echanges JOIN retours ON echange = id
WHERE 'incomplete' = ANY (motifs)
ORDER BY cree_le \gx
