-- 04 · ¿Quien falla más al principio mejora más?
-- Las 10 primeras partidas se separan en dos mitades:
--   impares -> miden cuánto falla cada persona
--   pares   -> miden su nivel de partida
-- Así el mismo golpe de suerte no aparece a la vez como causa y como mejora.
-- El nivel final sale de las partidas 41 a 60.

CREATE OR REPLACE VIEW persona_nivel AS
SELECT
    persona, edad,
    AVG(tasa_error)   FILTER (partida <= 10 AND partida % 2 = 1) AS error_inicial,
    AVG(aciertos_min) FILTER (partida <= 10 AND partida % 2 = 1) AS ritmo_impares,
    AVG(aciertos_min) FILTER (partida <= 10 AND partida % 2 = 0) AS ritmo_pares,
    AVG(aciertos_min) FILTER (partida > 40)                      AS ritmo_final
FROM partidas
GROUP BY persona, edad
HAVING COUNT(*) FILTER (partida <= 10 AND partida % 2 = 1) >= 2
   AND COUNT(*) FILTER (partida <= 10 AND partida % 2 = 0) >= 2
   AND COUNT(*) FILTER (partida > 40) >= 5;

CREATE OR REPLACE VIEW persona_grupo AS
SELECT *,
    ritmo_final - ritmo_impares AS mejora_simple,
    CASE WHEN error_inicial <= 0.05 THEN 1
         WHEN error_inicial <= 0.10 THEN 2
         WHEN error_inicial <= 0.20 THEN 3
         ELSE 4 END             AS grupo      -- hasta 5 %, 5-10 %, 10-20 %, más de 20 %
FROM persona_nivel;
