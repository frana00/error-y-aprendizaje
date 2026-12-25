"""Comprueba con pandas, sin usar el SQL, las cifras que muestra el panel."""
import json
from pathlib import Path

import numpy as np
import pandas as pd

RAIZ = Path(__file__).resolve().parent
texto = (RAIZ / "datos.js").read_text(encoding="utf-8")
D = json.loads(texto[texto.index("{"):].rstrip().rstrip(";"))

d = pd.read_csv(RAIZ / "datos" / "data_sim6007.csv",
                usecols=["user_id", "agebin", "game_result_id", "gamecount", "trial_num",
                         "response_time", "accuracy", "compatible", "isswitch"])
originales = len(d)
d = d.drop_duplicates()
d["error"] = 1 - d.accuracy
comprobadas = 0


def igual(nombre, a, b, tol=1e-3):
    global comprobadas
    assert np.isclose(a, b, atol=tol), f"{nombre}: {a} frente a {b}"
    comprobadas += 1


c = D["calidad"][0]
igual("duplicadas", originales - len(d), c["duplicadas"])
igual("filas limpias", len(d), c["filas_limpias"])

g = d.groupby(["user_id", "agebin", "gamecount"]).agg(
    error=("error", "mean"), aciertos=("accuracy", "sum"), ms=("response_time", "sum")).reset_index()
g["ritmo"] = g.aciertos / g.ms * 60000

for r in D["resumen"]:
    s = g if r["edad"] == 0 else g[g.agebin == r["edad"]]
    ini, fin = s[s.gamecount <= 5], s[s.gamecount > 50]
    igual("personas", s.user_id.nunique(), r["personas"])
    for col, valor in [("ritmo_inicio", ini.ritmo.mean()), ("ritmo_final", fin.ritmo.mean()),
                       ("error_inicio", ini.error.mean()), ("error_final", fin.error.mean())]:
        igual(col, valor, r[col])
for r in D["curva"]:
    s = g[(g.gamecount == r["partida"]) & ((r["edad"] == 0) | (g.agebin == r["edad"]))]
    igual("curva ritmo", s.ritmo.mean(), r["aciertos_min"])
    igual("curva error", s.error.mean(), r["tasa_error"])
for r in D["situacion"]:
    s = d[(d.isswitch == r["cambio_regla"]) & (d.compatible == r["compatible"]) & ((r["edad"] == 0) | (d.agebin == r["edad"]))]
    igual("situación", s.error.mean(), r["tasa_error"])

temprano = g[g.gamecount <= 10]
imp, par = (temprano[temprano.gamecount % 2 == k].groupby("user_id") for k in (1, 0))
fin = g[g.gamecount > 40].groupby("user_id")
p = pd.DataFrame({"e": imp.error.mean(), "ri": imp.ritmo.mean(), "rp": par.ritmo.mean(), "rf": fin.ritmo.mean(),
                  "ni": imp.size(), "np": par.size(), "nf": fin.size(), "edad": g.groupby("user_id").agebin.first()}).dropna()
p = p[(p.ni >= 2) & (p.np >= 2) & (p.nf >= 5)]
p["grupo"] = pd.cut(p.e, [-1, .05, .10, .20, 1], labels=[1, 2, 3, 4]).astype(int)
X = np.column_stack([p.rp, pd.get_dummies(p.edad).to_numpy(float)])
p["resto"] = p.rf - X @ np.linalg.lstsq(X, p.rf, rcond=None)[0]
for r in (r for r in D["grupos"] if r["edad"] == 0):
    s = p[p.grupo == r["grupo"]]
    igual("grupo n", len(s), r["n"])
    igual("grupo simple", (s.rf - s.ri).mean(), r["simple"])
    igual("grupo ajustada", s.resto.mean(), r["ajustada"])

print(f"{comprobadas} cifras del panel coinciden con el cálculo independiente.")
