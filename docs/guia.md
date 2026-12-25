# Error y aprendizaje · De la respuesta al indicador

[Inicio](../README.md) · [SQL](../sql/) · [Cálculos](../calculos.py) · [Pruebas](../tests/test_resultados.py)

## Flujo de datos

```mermaid
flowchart LR
    A[CSV de OSF] --> B[Quitar duplicados]
    B --> C[DuckDB]
    C --> D[Curva de práctica]
    C --> E[Pausa tras el error]
    C --> F[Error y nivel inicial]
    D --> G[resultados/*.csv]
    E --> G
    F --> G
    G --> H[datos.js]
    H --> I[Panel]
```

El CSV original se queda en `datos/`, fuera del control de versiones. Solo se publican promedios por edad, partida o grupo. Los grupos de error con menos de 10 personas se dejan vacíos.

## Consultas

| Archivo | Resultado |
|---|---|
| sql/01_limpieza.sql | Una fila por respuesta y control de claves repetidas |
| sql/02_aprendizaje.sql | Ritmo y error en cada partida |
| sql/03_tras_el_error.sql | Respuesta anterior y posterior a cada error, con funciones de ventana |
| sql/04_error_inicial.sql | Error inicial, nivel de partida y nivel final de cada persona |

## Diccionario

| Archivo | Campo | Definición |
|---|---|---|
| Varios | edad | 0 para todas las edades. De 2 a 7, tramos de diez años desde 21-30 hasta 71-80. |
| curva.csv, resumen.csv | aciertos_min, ritmo_inicio, ritmo_final | Aciertos divididos por el tiempo total de respuesta, en minutos. Inicio son las partidas 1-5 y final las 51-60. |
| curva.csv, resumen.csv | tasa_error, error_inicio, error_final | Proporción de respuestas incorrectas, de 0 a 1. |
| pausa.csv | salto, media | Milisegundos extra en la primera, segunda o tercera respuesta tras un error. |
| reincidencia.csv | media | Cambio en la probabilidad de fallar justo después de un error. |
| situacion.csv | cambio_regla, compatible | 1 si cambia la regla y 1 si la hoja apunta y se mueve en la misma dirección. |
| grupos.csv | grupo | Error en las partidas impares entre la 1 y la 10. 1 hasta 5 %, 2 de 5 a 10 %, 3 de 10 a 20 % y 4 más de 20 %. |
| grupos.csv | simple | Aciertos por minuto en las partidas 41-60 menos los de las impares iniciales. |
| grupos.csv | ajustada | Nivel final menos el esperado según el nivel en las partidas pares iniciales y la edad. |
| Varios | bajo, alto | Límites del intervalo de confianza del 95 %. |

## Cómo se estima la pausa

Para cada persona con al menos 10 errores se ajusta un modelo dentro de cada partida. Controla la dificultad de la respuesta y de la anterior, la posición desde el último cambio de regla y el avance de la partida. Solo se comparan tiempos de respuestas correctas. Luego se promedian las personas.

El notebook contrasta ese resultado (210 ms) con otro cálculo en SQL que resta la respuesta anterior al error de la posterior (212 ms).

## Verificación

Desde la raíz, con Python 3.11, ejecuta `python3 -m unittest discover -s tests -v`. GitHub Actions comprueba los resultados publicados y prueba las consultas con un ejemplo inventado, sin conexión a OSF. Con los datos originales, `python3 verificar.py` repite las curvas, los porcentajes de error y los grupos.
