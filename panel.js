const $ = id => document.getElementById(id);
const nf = (x, d = 0) => x.toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
const signo = (x, d = 0) => (Number(x.toFixed(d)) > 0 ? '+' : '') + nf(x, d);
const pct = (x, d = 1) => nf(x * 100, d) + ' %';
const de = (nombre, edad = estado.edad) => DATOS[nombre].filter(f => f.edad === edad);
const estado = { edad: 0, modo: 'simple' };

// ---- utilidades de dibujo ----
function el(tag, at = {}, texto) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in at) e.setAttribute(k, at[k]);
  if (texto != null) e.textContent = texto;
  return e;
}
function lienzo(id, alto, nombre) {
  const caja = $(id), W = Math.max(260, caja.clientWidth);
  const s = el('svg', { viewBox: `0 0 ${W} ${alto}`, height: alto, role: 'group', 'aria-label': nombre });
  caja.replaceChildren(s);
  return [s, W];
}
const tip = $('tip');
function mostrar(x, y, valor, lineas) {
  tip.replaceChildren();
  const b = document.createElement('b'); b.textContent = valor; tip.append(b);
  lineas.forEach(t => { const n = document.createElement('span'); n.textContent = t; tip.append(n); });
  const r = tip.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x + 14)) + 'px';
  tip.style.top = Math.max(8, y - r.height - 12) + 'px';
  tip.style.visibility = 'visible';
}
const ocultar = () => { tip.style.visibility = 'hidden'; };
function interactivo(g, valor, lineas) {
  g.setAttribute('tabindex', 0); g.setAttribute('role', 'img'); g.setAttribute('class', 'marca');
  g.setAttribute('aria-label', [valor, ...lineas].join('. '));
  g.addEventListener('pointermove', e => mostrar(e.clientX, e.clientY, valor, lineas));
  g.addEventListener('pointerleave', ocultar);
  g.addEventListener('focus', () => { const r = g.getBoundingClientRect(); mostrar(r.left + r.width / 2, r.top, valor, lineas); });
  g.addEventListener('blur', ocultar);
}

// ---- líneas por partida ----
function lineas(id, campo, max, paso, fmt, nombre) {
  const [s, W] = lienzo(id, 250, nombre), H = 250, iz = 40, de_ = 46, ar = 12, ab = 36;
  const X = p => iz + (p - 1) / 59 * (W - iz - de_), Y = v => H - ab - v / max * (H - ab - ar);
  for (let v = 0; v <= max + 1e-9; v += paso) {
    s.append(el('line', { x1: iz, x2: W - de_, y1: Y(v), y2: Y(v), stroke: v ? 'var(--grid)' : 'var(--axis)' }));
    s.append(el('text', { x: iz - 8, y: Y(v) + 4, 'text-anchor': 'end' }, fmt(v, 0)));
  }
  [1, 20, 40, 60].forEach(p => s.append(el('text', { x: X(p), y: H - ab + 18, 'text-anchor': 'middle' }, p)));
  s.append(el('text', { x: (iz + W - de_) / 2, y: H - 2, 'text-anchor': 'middle' }, 'Número de partida'));
  const series = estado.edad ? [[0, 'var(--contexto)'], [estado.edad, 'var(--serie)']] : [[0, 'var(--serie)']];
  const datos = series.map(([e]) => de('curva', e));
  series.forEach(([, color], i) => s.append(el('path', { d: 'M' + datos[i].map(f => `${X(f.partida)},${Y(f[campo])}`).join('L'), fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })));
  const foco = datos.at(-1), fin = foco.at(-1);
  s.append(el('circle', { cx: X(60), cy: Y(fin[campo]), r: 4, fill: 'var(--serie)', stroke: 'var(--surface)', 'stroke-width': 2 }));
  s.append(el('text', { x: X(60) + 8, y: Y(fin[campo]) + 4, class: 'valor' }, fmt(fin[campo], campo === 'tasa_error' ? 1 : 0)));
  const guia = el('line', { y1: ar, y2: H - ab, stroke: 'var(--axis)', visibility: 'hidden' }); s.append(guia);
  const zona = el('rect', { x: iz, y: 0, width: W - iz - de_, height: H - ab, fill: 'transparent', tabindex: 0, role: 'img', 'aria-label': nombre + '. Usa las flechas para recorrer las partidas.' });
  let actual = 60;
  const ver = (p, x, y) => {
    actual = p; guia.setAttribute('x1', X(p)); guia.setAttribute('x2', X(p)); guia.setAttribute('visibility', 'visible');
    const L = [`Partida ${p}`]; if (estado.edad) L.push(`Todas las edades: ${fmt(datos[0][p - 1][campo], 1)}`);
    mostrar(x, y, fmt(foco[p - 1][campo], 1), L);
  };
  const teclado = p => { const r = s.getBoundingClientRect(); ver(p, r.left + X(p), r.top + Y(foco[p - 1][campo])); };
  const salir = () => { guia.setAttribute('visibility', 'hidden'); ocultar(); };
  zona.addEventListener('pointermove', e => { const r = s.getBoundingClientRect(); ver(Math.max(1, Math.min(60, Math.round((e.clientX - r.left - iz) / (W - iz - de_) * 59) + 1)), e.clientX, e.clientY); });
  zona.addEventListener('pointerleave', salir); zona.addEventListener('blur', salir);
  zona.addEventListener('focus', () => teclado(actual));
  zona.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); teclado(Math.max(1, Math.min(60, actual + d))); } });
  s.append(zona);
}

// ---- barras horizontales, con intervalo opcional y eje que puede cruzar el cero ----
function barras(id, filas, { min = 0, max, paso, fmt, nombre, rot = 130, eje }) {
  const alto = filas.length * 46 + 44, [s, W] = lienzo(id, alto, nombre), de_ = 60;
  const X = v => rot + (v - min) / (max - min) * (W - rot - de_);
  for (let v = min; v <= max + 1e-9; v += paso) {
    const x = X(v), cero = Math.abs(v) < 1e-9;
    s.append(el('line', { x1: x, x2: x, y1: 0, y2: alto - 42, stroke: cero ? 'var(--axis)' : 'var(--grid)' }));
    s.append(el('text', { x, y: alto - 24, 'text-anchor': 'middle' }, eje(v)));
  }
  filas.forEach((f, i) => {
    const y = i * 46 + 21;
    f.rotulo.forEach((t, k) => s.append(el('text', { x: 0, y: y + (f.rotulo.length > 1 ? k * 15 - 3 : 4), ...(k ? {} : { style: 'fill:var(--ink);font-size:13px' }) }, t)));
    if (f.v == null) { s.append(el('text', { x: X(0) + 8, y: y + 4 }, 'Menos de 10 personas')); return; }
    const g = el('g'), a = X(0), b = X(f.v), w = Math.abs(b - a), r = Math.min(4, w), d = b >= a ? 1 : -1;
    g.append(el('rect', { x: rot, y: y - 20, width: W - rot, height: 40, fill: 'transparent' }));
    g.append(el('path', { class: 'barra', fill: 'var(--serie)', d: `M${a},${y - 10}H${b - d * r}Q${b},${y - 10} ${b},${y - 10 + r}V${y + 10 - r}Q${b},${y + 10} ${b - d * r},${y + 10}H${a}Z` }));
    let borde = Math.max(a, b);
    if (f.bajo != null) { g.append(el('line', { x1: X(f.bajo), x2: X(f.alto), y1: y, y2: y, stroke: 'var(--ink)', 'stroke-width': 1.5 })); borde = Math.max(borde, X(f.alto)); }
    g.append(el('text', { x: borde + 8, y: y + 4, class: 'valor' }, fmt(f.v)));
    interactivo(g, fmt(f.v), f.detalle); s.append(g);
  });
}

function dibujar() {
  ocultar();
  const e = estado.edad, r = de('resumen')[0], p = de('pausa'), re = de('reincidencia')[0];
  const quien = e ? `De ${DATOS.edades[e].replace('-', ' a ')} años` : 'Todas las edades';
  const k = [
    ['Personas', nf(r.personas), `${nf(r.intentos)} respuestas`],
    ['Aciertos por minuto', `${nf(r.ritmo_inicio)} → ${nf(r.ritmo_final)}`, 'Partidas 1-5 frente a 51-60'],
    ['Respuestas incorrectas', `${nf(r.error_inicio * 100, 1)} → ${pct(r.error_final)}`, 'Partidas 1-5 frente a 51-60'],
    ['Pausa tras un error', `${signo(p[0].media)} ms`, `Frena el ${nf(p[0].proporcion_positiva * 100)} % de las personas`],
  ];
  $('kpis').replaceChildren(...k.map(([l, v, d]) => {
    const c = document.createElement('div'); 
    [['l', l], ['v', v], ['d', d]].forEach(([cl, t]) => { const n = document.createElement('div'); n.className = cl; n.textContent = t; c.append(n); });
    return c;
  }));
  document.querySelectorAll('[data-leyenda]').forEach(n => {
    n.replaceChildren(...(e ? [[quien, 'var(--serie)'], ['Todas las edades', 'var(--contexto)']] : []).map(([t, c]) => { const s = document.createElement('span'); s.textContent = t; s.style.setProperty('--c', c); return s; }));
    n.hidden = !e; n.style.display = e ? '' : 'none';
  });
  lineas('g-ritmo', 'aciertos_min', 80, 20, (v, d) => nf(v, d), 'Aciertos por minuto por partida');
  lineas('g-error', 'tasa_error', .24, .06, (v, d) => pct(v, d), 'Porcentaje de error por partida');

  const nombres = ['Primera', 'Segunda', 'Tercera'];
  barras('g-pausa', p.map((f, i) => ({ rotulo: [nombres[i], 'respuesta'], v: f.media, bajo: f.bajo, alto: f.alto, detalle: [`${nombres[i]} respuesta tras el error`, `Intervalo: ${nf(f.bajo)} a ${nf(f.alto)} ms`, `${nf(f.n)} personas`] })),
    { max: 350, paso: 100, rot: 84, fmt: v => signo(v) + ' ms', eje: v => nf(v), nombre: 'Milisegundos extra tras un error' });
  $('t-pausa').textContent = `Frenar no evita otro fallo: justo después de un error, la probabilidad de volver a fallar sube ${nf(re.media * 100, 1)} puntos.` + (e ? '' : ' La pausa crece con la edad, de 132 ms a los 21-30 años a 293 ms a los 71-80.');

  const sit = de('situacion'), busca = (c, k) => sit.find(f => f.cambio_regla === c && f.compatible === k);
  barras('g-situacion', [[1, 0, 'Dirección distinta', 'al cambiar de regla'], [0, 0, 'Dirección distinta', 'con la misma regla'], [1, 1, 'Misma dirección', 'al cambiar de regla'], [0, 1, 'Misma dirección', 'con la misma regla']]
    .map(([c, k, a, b]) => { const f = busca(c, k); return { rotulo: [a, b], v: f.tasa_error, detalle: [`${a}, ${b}`, `${nf(f.intentos)} respuestas`] }; }),
    { max: .15, paso: .05, fmt: v => pct(v), eje: v => pct(v, 0), nombre: 'Porcentaje de error por situación' });
  const conf = sit.filter(f => !f.compatible), tot = sit.reduce((a, f) => a + f.tasa_error * f.intentos, 0);
  $('t-situacion').textContent = `El ${nf(conf.reduce((a, f) => a + f.tasa_error * f.intentos, 0) / tot * 100)} % de los errores ocurre cuando la hoja apunta a un lado y se mueve hacia otro.`;

  const simple = estado.modo === 'simple', g = de('grupos');
  $('s-grupos').textContent = simple ? 'Cuánto suben los aciertos por minuto entre el inicio y las partidas 41-60, según el porcentaje de error inicial' : 'Aciertos por minuto al final, por encima o por debajo de lo esperado para el nivel inicial de cada persona';
  barras('g-grupos', g.map(f => ({ rotulo: [DATOS.nombres_grupo[f.grupo] + ' de error', f.n == null ? '' : `${nf(f.n)} personas`], v: f[estado.modo], bajo: f[estado.modo + '_bajo'], alto: f[estado.modo + '_alto'], detalle: [`${DATOS.nombres_grupo[f.grupo]} de error inicial`, f.n == null ? '' : `Intervalo: ${nf(f[estado.modo + '_bajo'], 1)} a ${nf(f[estado.modo + '_alto'], 1)}`, `${nf(f.n ?? 0)} personas`] })),
    simple ? { max: 30, paso: 10, fmt: v => signo(v, 1), eje: v => nf(v), rot: 150, nombre: 'Mejora sin ajustar' } : { min: -15, max: 10, paso: 5, fmt: v => signo(v, 1), eje: v => signo(v), rot: 150, nombre: 'Diferencia frente a lo esperado' });
  $('t-grupos').textContent = e
    ? 'Con una sola franja de edad los grupos son pequeños y los intervalos, muy anchos. La conclusión principal se apoya en todas las edades.'
    : simple
      ? 'Parece que fallar entre un 10 y un 20 % fuera lo ideal: ese grupo es el que más sube. Pero también empezaba desde más abajo y tenía más margen. Cambia a la comparación justa.'
      : 'La ventaja desaparece. Hasta un 20 % de error, los grupos terminan casi donde se esperaba. Quienes fallaban más del 20 % quedan 4,6 aciertos por minuto por debajo.';
  tablas();
}

function tablas() {
  const t = (titulo, cab, filas) => {
    const d = document.createElement('div'); d.className = 'tabla';
    const x = document.createElement('table'); x.createCaption().textContent = titulo;
    const h = x.createTHead().insertRow(); cab.forEach(c => { const n = document.createElement('th'); n.scope = 'col'; n.textContent = c; h.append(n); });
    const b = x.createTBody(); filas.forEach(f => { const r = b.insertRow(); f.forEach(c => r.insertCell().textContent = c); });
    d.append(x); return d;
  };
  const E = Object.keys(DATOS.edades).map(Number), s = (v, d) => v == null ? '<10 pers.' : signo(v, d);
  $('tablas').replaceChildren(
    t('Resumen por edad', ['Edad', 'Personas', 'Aciertos/min inicio', 'Aciertos/min final', 'Error inicio', 'Error final', 'Pausa tras error (ms)', 'Segunda (ms)', 'Tercera (ms)'],
      E.map(e => { const r = de('resumen', e)[0], p = de('pausa', e); return [DATOS.edades[e], nf(r.personas), nf(r.ritmo_inicio, 1), nf(r.ritmo_final, 1), pct(r.error_inicio), pct(r.error_final), ...p.map(f => signo(f.media))]; })),
    t('Mejora según el error inicial (edad seleccionada)', ['Error inicial', 'Personas', 'Mejora sin ajustar', 'Frente a lo esperado'], de('grupos').map(f => [DATOS.nombres_grupo[f.grupo], f.n == null ? '<10' : nf(f.n), s(f.simple, 1), s(f.ajustada, 1)])),
    t('Error por situación (edad seleccionada)', ['Dirección', 'Cambio de regla', 'Error', 'Respuestas'], de('situacion').map(f => [f.compatible ? 'Misma' : 'Distinta', f.cambio_regla ? 'Sí' : 'No', pct(f.tasa_error), nf(f.intentos)])),
    t('Curva de práctica (edad seleccionada)', ['Partida', 'Aciertos/min', 'Error', 'Personas'], de('curva').map(f => [f.partida, nf(f.aciertos_min, 1), pct(f.tasa_error), nf(f.personas)])));
}

function botones(id, opciones, clave) {
  $(id).replaceChildren(...opciones.map(([v, t]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', estado[clave] === v);
    b.onclick = () => { estado[clave] = v; [...b.parentNode.children].forEach(n => n.setAttribute('aria-pressed', n === b)); dibujar(); };
    return b;
  }));
}
botones('edades', Object.entries(DATOS.edades).map(([k, v]) => [Number(k), v]), 'edad');
botones('modos', [['simple', 'A simple vista'], ['ajustada', 'Comparación justa']], 'modo');
let espera, ancho = innerWidth;
addEventListener('resize', () => { if (innerWidth !== ancho) { ancho = innerWidth; clearTimeout(espera); espera = setTimeout(dibujar, 120); } });
addEventListener('scroll', ocultar, { passive: true });
dibujar();
