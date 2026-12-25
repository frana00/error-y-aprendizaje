-- 03 · ¿Qué pasa justo después de un error?
-- Funciones de ventana para mirar el intento anterior y el siguiente.
-- Solo cuentan como vecinos los intentos consecutivos de la misma partida.

CREATE OR REPLACE TABLE secuencia AS
WITH vecinos AS (
    SELECT *,
        LAG(intento)     OVER w AS intento_prev,
        LAG(error)       OVER w AS error_prev,
        LAG(ms)          OVER w AS ms_prev,
        LEAD(intento)    OVER w AS intento_sig,
        LEAD(error)      OVER w AS error_sig,
        LEAD(ms)         OVER w AS ms_sig
    FROM intentos
    WINDOW w AS (PARTITION BY partida_id ORDER BY intento)
)
SELECT * REPLACE (
    CASE WHEN intento_prev = intento - 1 THEN error_prev END AS error_prev,
    CASE WHEN intento_prev = intento - 1 THEN ms_prev    END AS ms_prev,
    CASE WHEN intento_sig  = intento + 1 THEN error_sig  END AS error_sig,
    CASE WHEN intento_sig  = intento + 1 THEN ms_sig     END AS ms_sig)
FROM vecinos;

-- Pausa por persona: respuesta posterior al error menos la anterior al mismo error.
-- Ambas deben ser correctas y la persona necesita al menos 10 casos.
CREATE OR REPLACE VIEW pausa_persona AS
SELECT persona, edad, COUNT(*) AS errores, AVG(ms_sig - ms_prev) AS pausa_ms
FROM secuencia
WHERE error = 1 AND error_prev = 0 AND error_sig = 0
GROUP BY persona, edad
HAVING COUNT(*) >= 10;

-- Dónde se falla: situación del intento.
CREATE OR REPLACE VIEW error_por_situacion AS
SELECT COALESCE(edad, 0) AS edad, cambio_regla, compatible,
       AVG(error) AS tasa_error, COUNT(*) AS intentos
FROM intentos
GROUP BY GROUPING SETS ((edad, cambio_regla, compatible), (cambio_regla, compatible));
