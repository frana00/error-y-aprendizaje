import csv
import json
import tempfile
import unittest
from pathlib import Path

import calculos

RAIZ = calculos.RAIZ


def leer(nombre):
    with (RAIZ / 'resultados' / f'{nombre}.csv').open(encoding='utf8') as archivo:
        return list(csv.DictReader(archivo))


class Resultados(unittest.TestCase):
    def test_calidad(self):
        c = {k: int(v) for k, v in leer('calidad')[0].items()}
        self.assertEqual(c['filas_originales'] - c['duplicadas'], c['filas_limpias'])
        self.assertEqual(c['claves_repetidas'], 0)
        self.assertEqual(c['personas'], 1000)

    def test_edades_suman_el_total(self):
        for campo in ['personas', 'intentos']:
            filas = {r['edad']: int(r[campo]) for r in leer('resumen')}
            self.assertEqual(filas.pop('0'), sum(filas.values()))
        self.assertEqual(len({(r['edad'], r['partida']) for r in leer('curva')}), 7 * 60)

    def test_cifras_del_readme(self):
        total = leer('resumen')[0]
        self.assertEqual([round(float(total[k])) for k in ['ritmo_inicio', 'ritmo_final']], [45, 65])
        pausa = {(r['edad'], r['salto']): round(float(r['media'])) for r in leer('pausa')}
        self.assertEqual([pausa[k] for k in [('0', '1'), ('0', '2'), ('2', '1'), ('7', '1')]], [210, 53, 132, 293])
        grupos = [r for r in leer('grupos') if r['edad'] == '0']
        self.assertEqual([int(r['n']) for r in grupos], [514, 250, 92, 71])
        self.assertEqual([round(float(r['simple']), 1) for r in grupos], [15.9, 18.1, 21.0, 17.6])
        self.assertEqual([round(float(r['ajustada']), 1) for r in grupos], [0.3, 0.6, 0.5, -4.6])

    def test_grupos_pequenos_ocultos(self):
        for r in leer('grupos'):
            if r['n']:
                self.assertGreaterEqual(int(r['n']), calculos.MINIMO_GRUPO)
            else:
                self.assertEqual(r['simple'] + r['ajustada'], '')

    def test_panel_coincide_con_csv(self):
        texto = (RAIZ / 'datos.js').read_text(encoding='utf8')
        panel = json.loads(texto[texto.index('{'):].rstrip().rstrip(';'))
        for nombre in ['resumen', 'curva', 'pausa', 'grupos', 'situacion', 'reincidencia']:
            filas = leer(nombre)
            self.assertEqual(len(panel[nombre]), len(filas))
            for a, b in zip(panel[nombre], filas):
                for campo, valor in b.items():
                    if valor == '':
                        self.assertIsNone(a[campo])
                    else:
                        self.assertAlmostEqual(a[campo], float(valor), places=3)


class Consultas(unittest.TestCase):
    """Ejemplo inventado: una persona, una partida y un error en el tercer intento."""

    def setUp(self):
        campos = 'user_id,agebin,game_result_id,gamecount,trial_num,response_time,accuracy,compatible,isswitch,trialtypecount'
        ms = [500, 600, 700, 900, 650]
        filas = [f'1,2,10,1,{i},{t},{int(i != 3)},1,0,{i}' for i, t in enumerate(ms, 1)]
        self.carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(self.carpeta.cleanup)
        ruta = Path(self.carpeta.name) / 'ejemplo.csv'
        ruta.write_text('\n'.join([campos, *filas, filas[0]]) + '\n', encoding='utf8')  # repite una fila
        self.con = calculos.conectar(ruta)
        self.addCleanup(self.con.close)

    def test_quita_duplicados(self):
        self.assertEqual(self.con.execute('SELECT filas_originales, filas_limpias, duplicadas FROM calidad').fetchone(), (6, 5, 1))

    def test_aciertos_por_minuto(self):
        ritmo, error = self.con.execute('SELECT aciertos_min, tasa_error FROM partidas').fetchone()
        self.assertAlmostEqual(ritmo, 4 / (3350 / 60000))
        self.assertAlmostEqual(error, 0.2)

    def test_vecinos_del_error(self):
        antes, despues = self.con.execute('SELECT ms_prev, ms_sig FROM secuencia WHERE error = 1').fetchone()
        self.assertEqual(despues - antes, 300)


if __name__ == '__main__':
    unittest.main()
