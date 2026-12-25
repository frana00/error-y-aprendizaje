-- 02 · ¿Mejoran con la práctica?
-- Aciertos por minuto = aciertos / tiempo total de respuesta de la partida.

CREATE OR REPLACE TABLE partidas AS
SELECT
    persona, edad, partida,
    AVG(error)                              AS tasa_error,
    SUM(acierto) / (SUM(ms) / 60000.0)      AS aciertos_min,
    COUNT(*)                                AS intentos
FROM intentos
GROUP BY persona, edad, partida;

-- edad = 0 reúne todas las edades.
CREATE OR REPLACE VIEW curva AS
SELECT
    COALESCE(edad, 0)   AS edad,
    partida,
    AVG(aciertos_min)   AS aciertos_min,
    AVG(tasa_error)     AS tasa_error,
    COUNT(*)            AS personas
FROM partidas
GROUP BY GROUPING SETS ((edad, partida), (partida));

CREATE OR REPLACE VIEW resumen_practica AS
SELECT
    COALESCE(edad, 0)                                           AS edad,
    COUNT(DISTINCT persona)                                     AS personas,
    SUM(intentos)                                               AS intentos,
    AVG(aciertos_min) FILTER (partida <= 5)                     AS ritmo_inicio,
    AVG(aciertos_min) FILTER (partida > 50)                     AS ritmo_final,
    AVG(tasa_error)   FILTER (partida <= 5)                     AS error_inicio,
    AVG(tasa_error)   FILTER (partida > 50)                     AS error_final
FROM partidas
GROUP BY GROUPING SETS ((edad), ());
