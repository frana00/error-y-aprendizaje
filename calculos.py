"""Ejecuta las consultas SQL y los modelos, y exporta los resultados agregados.

Uso: python calculos.py            (espera datos/data_sim6007.csv)
"""
import json
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd
import statsmodels.formula.api as smf

RAIZ = Path(__file__).resolve().parent
EDADES = {0: "Todas", 2: "21-30", 3: "31-40", 4: "41-50", 5: "51-60", 6: "61-70", 7: "71-80"}
GRUPOS = {1: "Hasta 5 %", 2: "5-10 %", 3: "10-20 %", 4: "Más de 20 %"}
MINIMO_GRUPO = 10  # no se publican grupos con menos personas


def conectar(csv=RAIZ / "datos" / "data_sim6007.csv"):
    con = duckdb.connect()
    con.execute("CREATE TABLE crudo AS SELECT * FROM read_csv(?, nullstr=['NaN', ''])", [str(csv)])
    for archivo in sorted((RAIZ / "sql").glob("*.sql")):
        con.execute(archivo.read_text(encoding="utf-8"))
    return con


def media_ic(valores):
    x = np.asarray(valores, dtype=float)
    ee = x.std(ddof=1) / np.sqrt(len(x))
    return {"media": x.mean(), "bajo": x.mean() - 1.96 * ee, "alto": x.mean() + 1.96 * ee, "n": len(x)}


def efecto_por_persona(con, salto=1, resultado="ms"):
    """Efecto de un error ocurrido `salto` intentos antes, estimado persona a persona.

    Compara dentro de cada partida y controla la dificultad del intento, la del
    anterior, la posición en la racha y el avance de la partida.
    """
    q = con.execute("""
        SELECT persona, edad, partida_id, intento, ms, error, compatible, posicion,
               LAG(compatible) OVER w AS compatible_prev,
               LAG(error, 1) OVER w AS e1, LAG(error, 2) OVER w AS e2, LAG(error, 3) OVER w AS e3,
               intento - LAG(intento, $s) OVER w AS distancia
        FROM intentos WINDOW w AS (PARTITION BY partida_id ORDER BY intento)
        ORDER BY persona, partida_id, intento""", {"s": salto}).df()
    q = q[q.distancia == salto]
    for k in range(1, salto):          # los intentos intermedios deben ser correctos
        q = q[q[f"e{k}"] == 0]
    if resultado == "ms":              # tiempos solo de respuestas correctas
        q = q[q.error == 0]
    foco = f"e{salto}"
    X = q[[foco, "compatible", "compatible_prev", "intento"]].astype(float)
    for p in range(2, 9):
        X[f"pos{p}"] = (q.posicion == p).astype(float)
    X = (X - X.groupby(q.partida_id).transform("mean")).to_numpy()
    y = (q[resultado] - q.groupby("partida_id")[resultado].transform("mean")).to_numpy(float)
    filas = []
    cortes = np.flatnonzero(np.r_[True, np.diff(q.persona.to_numpy()) != 0, True])
    err, per, eda = q[foco].to_numpy(), q.persona.to_numpy(), q.edad.to_numpy()
    for a, b in zip(cortes[:-1], cortes[1:]):
        if err[a:b].sum() >= 10:
            filas.append((per[a], eda[a], np.linalg.lstsq(X[a:b], y[a:b], rcond=None)[0][0]))
    return pd.DataFrame(filas, columns=["persona", "edad", "efecto"])


def modelo_error_inicial(tabla):
    """Nivel final según el error inicial, con y sin ajustar el nivel de partida."""
    t = tabla.assign(e10=tabla.error_inicial * 10)   # por cada 10 puntos más de error
    salida = {}
    for nombre, datos, formula in [
        ("ajustado", t, "ritmo_final ~ e10 + ritmo_pares + C(edad)"),
        ("ajustado, sin quienes fallan más del 20 %", t[t.grupo < 4], "ritmo_final ~ e10 + ritmo_pares + C(edad)"),
    ]:
        m = smf.ols(formula, datos).fit(cov_type="HC3")
        bajo, alto = m.conf_int().loc["e10"]
        salida[nombre] = {"efecto": m.params["e10"], "bajo": bajo, "alto": alto, "p": m.pvalues["e10"], "n": int(m.nobs)}
    return pd.DataFrame(salida).T


def grupos_error(tabla):
    """Mejora simple y diferencia frente a lo esperado por nivel de partida, por grupo."""
    filas = []
    for edad in EDADES:
        t = tabla if edad == 0 else tabla[tabla.edad == edad]
        formula = "ritmo_final ~ ritmo_pares" + (" + C(edad)" if edad == 0 else "")
        t = t.assign(ajustada=smf.ols(formula, t).fit().resid)
        for g in GRUPOS:
            s = t[t.grupo == g]
            fila = {"edad": edad, "grupo": g, "n": len(s)}
            if len(s) >= MINIMO_GRUPO:
                for col, pre in [("mejora_simple", "simple"), ("ajustada", "ajustada")]:
                    r = media_ic(s[col])
                    fila |= {pre: r["media"], f"{pre}_bajo": r["bajo"], f"{pre}_alto": r["alto"]}
            else:
                fila["n"] = None       # tampoco se publica el recuento exacto
            filas.append(fila)
    return pd.DataFrame(filas)


def pausas(con):
    filas, detalle = [], {}
    for k in (1, 2, 3):
        e = detalle[k] = efecto_por_persona(con, k)
        for edad in EDADES:
            s = e if edad == 0 else e[e.edad == edad]
            filas.append({"edad": edad, "salto": k, **media_ic(s.efecto), "proporcion_positiva": (s.efecto > 0).mean()})
    return pd.DataFrame(filas), detalle


def calcular(con):
    tabla = con.execute("SELECT * FROM persona_grupo ORDER BY persona").df()
    pausa, detalle = pausas(con)
    reincide = efecto_por_persona(con, 1, "error")
    r = {
        "calidad": con.execute("SELECT * FROM calidad").df(),
        "resumen": con.execute("SELECT * FROM resumen_practica ORDER BY edad").df(),
        "curva": con.execute("SELECT * FROM curva ORDER BY edad, partida").df(),
        "situacion": con.execute("SELECT * FROM error_por_situacion ORDER BY edad, cambio_regla, compatible").df(),
        "pausa": pausa,
        "reincidencia": pd.DataFrame([
            {"edad": e, **media_ic((reincide if e == 0 else reincide[reincide.edad == e]).efecto)} for e in EDADES]),
        "grupos": grupos_error(tabla),
        "modelo": modelo_error_inicial(tabla).reset_index(names="modelo"),
    }
    for df in r.values():              # recuentos como enteros
        for col in {"n", "intentos", "personas"} & set(df.columns):
            df[col] = df[col].astype("Int64")
    return r, tabla, detalle


def exportar(r):
    for nombre, df in r.items():
        df.to_csv(RAIZ / "resultados" / f"{nombre}.csv", index=False, float_format="%.5f")
    datos = {"edades": EDADES, "nombres_grupo": GRUPOS}
    for nombre, df in r.items():
        datos[nombre] = json.loads(df.to_json(orient="records", double_precision=4))
    (RAIZ / "datos.js").write_text(
        "// Generado por calculos.py. Solo resultados agregados, sin datos individuales.\n"
        "const DATOS = " + json.dumps(datos, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")


if __name__ == "__main__":
    resultados, _, _ = calcular(conectar())
    exportar(resultados)
    print(resultados["calidad"].T.to_string(header=False))
