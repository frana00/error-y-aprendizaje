-- 01 · Limpieza (DuckDB)
-- Entrada: tabla `crudo`, copia literal de data_sim6007.csv.
-- Salida: vista `intentos`, una fila por respuesta y sin duplicados.

CREATE OR REPLACE TABLE intentos AS
SELECT DISTINCT
    user_id                AS persona,
    agebin                 AS edad,          -- 2 = 21-30 ... 7 = 71-80
    game_result_id         AS partida_id,
    gamecount              AS partida,       -- 1 a 60, orden de práctica
    trial_num              AS intento,
    response_time          AS ms,
    accuracy               AS acierto,
    1 - accuracy           AS error,
    compatible,                              -- 1 = la hoja apunta y se mueve igual
    isswitch               AS cambio_regla,
    LEAST(trialtypecount, 8) AS posicion     -- lugar dentro de la racha de una regla
FROM crudo;

-- Control de calidad: una sola fila por persona, partida e intento.
CREATE OR REPLACE VIEW calidad AS
SELECT
    (SELECT COUNT(*) FROM crudo)                                AS filas_originales,
    (SELECT COUNT(*) FROM intentos)                             AS filas_limpias,
    (SELECT COUNT(*) FROM crudo) - (SELECT COUNT(*) FROM intentos) AS duplicadas,
    (SELECT COUNT(*) FROM (
        SELECT 1 FROM intentos
        GROUP BY persona, partida_id, intento HAVING COUNT(*) > 1)) AS claves_repetidas,
    (SELECT COUNT(DISTINCT persona) FROM intentos)              AS personas,
    (SELECT COUNT(DISTINCT partida_id) FROM intentos)           AS partidas;
