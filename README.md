# ¿Aprendemos más cuando nos equivocamos?

[![Calidad de datos](https://github.com/frana00/error-y-aprendizaje/actions/workflows/calidad.yml/badge.svg?branch=main)](https://github.com/frana00/error-y-aprendizaje/actions/workflows/calidad.yml) · [Arquitectura y diccionario](docs/guia.md) · [Pruebas](tests/)

**¿Mejoran más las personas que más fallan al empezar?** En este juego de entrenamiento cognitivo, no. Quienes fallaban entre un 10 y un 20 % parecían avanzar más, pero **la ventaja desapareció** al comparar personas con un nivel inicial similar.

**[Abrir el panel interactivo](https://frana00.github.io/error-y-aprendizaje/)** · [Python](calculos.py) · [SQL](sql/) · [Notebook](analisis.ipynb) · [Resultados](resultados/)

[![Panel sobre error y aprendizaje. Los aciertos por minuto suben de 45 a 65 y las respuestas incorrectas bajan del 8,1 al 4,0 %.](panel.png)](https://frana00.github.io/error-y-aprendizaje/)

## Qué cambia al comparar niveles similares

| Error inicial | Personas | Mejora a simple vista | Frente a lo esperado por su nivel |
|---|---:|---:|---:|
| Hasta 5 % | 514 | +15,9 | +0,3 |
| 5-10 % | 250 | +18,1 | +0,6 |
| 10-20 % | 92 | **+21,0** | +0,5 |
| Más de 20 % | 71 | +17,6 | **−4,6** |

Valores en aciertos por minuto. Quien empieza peor tiene más margen de mejora, y una mala racha inicial tiende a corregirse sola. Para separar ambos efectos medí el error en las partidas impares del inicio y el nivel de partida en las pares. Después comparé el nivel final de cada persona con el esperado.

La relación negativa que queda se concentra en las 71 personas que fallaban más del 20 %. Sin ellas no se distingue de cero (−0,8 aciertos por minuto por cada 10 puntos de error, IC 95 % de −2,0 a 0,4).

## Qué pasa justo después de un error

- **La siguiente respuesta tarda 210 ms más.** Le ocurre al 99 % de las personas y baja a 53 ms en la segunda respuesta.
- **La pausa es mayor en las personas de más edad.** Pasa de 132 ms a los 21-30 años a 293 ms a los 71-80.
- **Frenar no evita otro fallo.** La probabilidad de volver a fallar sube 5,1 puntos.

Son asociaciones y no permiten atribuir causas. Parte de la pausa puede deberse a cómo el juego avisa del error. Para saber si equivocarse ayuda, propondría un experimento que asignara al azar distintos niveles de dificultad.

## Reproducir el análisis

Los datos originales no están en este repositorio. Descarga `data_sim6007.zip` desde [OSF](https://osf.io/sxr5f/), carpeta *data / Sample 1000 individuals*, y deja `data_sim6007.csv` en `datos/`. Con Python 3.11 o superior, desde la raíz:

```sh
python3 -m pip install -r requirements.txt
python3 calculos.py
python3 verificar.py
python3 -m unittest
```

`calculos.py` ejecuta las consultas en DuckDB, ajusta los modelos y genera los resultados. `verificar.py` repite 917 cifras con pandas, sin usar el SQL. Las pruebas funcionan sin descargar los datos. Abre index.html en tu navegador para explorar el panel sin servidor.

**Unidad de análisis.** Cada fila original es una respuesta. Tras quitar 49.464 filas duplicadas quedan 2.688.121 respuestas de 1.000 personas en 46.470 partidas. La comparación por error inicial incluye a las 927 con suficientes partidas al principio y al final.

**Alcance.** La muestra solo incluye a personas que siguieron jugando. Los datos miden aprendizaje en un juego, no cambios en el cerebro. Es un análisis exploratorio, sin hipótesis registradas de antemano.

## Fuente

Steyvers, M., Hawkins, G. E., Karayanidis, F. y Brown, S. D. (2019). [A large-scale analysis of task switching practice effects across the lifespan](https://doi.org/10.1073/pnas.1906788116). *PNAS*, 116(36). Datos en [OSF](https://osf.io/sxr5f/).

El repositorio original no indica una licencia. Por eso aquí se publican el código y los resultados agregados, sin los datos individuales. Análisis independiente, sin relación con los autores ni con Lumosity.
