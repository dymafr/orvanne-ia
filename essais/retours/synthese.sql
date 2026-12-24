-- Les motifs des retours « À revoir », du plus fréquent au plus rare.
SELECT motif, count(*)
FROM retours, unnest(motifs) AS motif
GROUP BY motif
ORDER BY count(*) DESC, motif;
