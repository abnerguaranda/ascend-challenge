(() => {
const { fmt, day } = Charts, $ = s => document.querySelector(s), main = $('#main'), dlg = $('#dlg');
const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mem = { get: k => { try { return localStorage.getItem('ascend:' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('ascend:' + k, v); } catch { } } };
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' });

/* ---------- datos ---------- */
const ROSTER = [['P01', 'Kevin', '#14b896'], ['P02', 'Ricardo', '#f0605a'], ['P03', 'Alexis', '#8b7cf6'], ['P04', 'Abner', '#c98a12']].map(([id, name, color]) => ({ id, name, color }));
const DEFAULTS = { sportStart: '2026-12-14', initFrom: '2027-01-04', initTo: '2027-01-07', finalDate: '2027-05-01', finalFrom: '2027-04-30', tripFrom: '2027-05-21', tripTo: '2027-05-29', flight: 490, appStart: '2026-12-30' };
const raw = Object.fromEntries(Store.COLLS.map(c => [c, []]));
const S = { view: 'inicio', me: mem.get('me'), who: null, bodyMode: 'muscle', metric: 'bf', cmp: 'bf', filter: 'todos', tab: 'registro', lvl: 'todos', guide: null, simTab: 'deporte', status: 'loading', dlg: null };
let store = null, reader = null;
const METRICS = {
  bf: { name: 'Grasa corporal', short: 'Grasa', unit: '%', dec: 1 }, ffm: { name: 'Masa libre de grasa', short: 'Masa sin grasa', unit: 'kg', dec: 2 },
  waist: { name: 'Cintura', short: 'Cintura', unit: 'cm', dec: 1 }, fold: { name: 'Pliegue abdominal', short: 'Pliegue', unit: 'mm', dec: 1 }, weight: { name: 'Peso', short: 'Peso', unit: 'kg', dec: 2 },
};
const IND = [['bfDrop', 'Reducción de grasa'], ['bfRange', 'Rango final de grasa'], ['ffm', 'Masa libre de grasa'], ['waist', 'Reducción de cintura'], ['fold', 'Reducción de pliegue']];
const PHASE = { preliminar: 'Preliminar', inicial: 'Inicial oficial', control: 'Control', final: 'Final' };
/* De dónde sale cada medida. Solo las cuatro primeras puntúan; el resto del informe es referencial. */
const SCORED = ['bf', 'ffm', 'waist', 'fold'], TOOL = { waist: 'Cinta métrica', fold: 'Plicómetro' };
const srcKey = k => k === 'waist' || k === 'fold' ? k : 'bia';
const srcOf = (m, k) => { const q = srcKey(k), v = m?.src?.[q]; return q === 'bia' ? v || 'Bioimpedancia, equipo sin anotar' : (v || TOOL[q]) + ', técnica ISAK'; };
const SEG = [['bi', 'Brazo izq.'], ['bd', 'Brazo der.'], ['t', 'Torso'], ['pi', 'Pierna izq.'], ['pd', 'Pierna der.']];

const cfg = () => ({ ...DEFAULTS, ...(raw.config.find(c => c.id === 'edition') || {}) });
const person = id => { const b = ROSTER.find(p => p.id === id); return b && { ...b, goals: {}, ...(raw.participants.find(p => p.id === id) || {}) }; };
const people = () => ROSTER.map(p => person(p.id));
const doc = p => { const { id, name, color, ...o } = person(p); return o; };
const votesFor = id => ROSTER.map(p => ({ ...person(p.id), vote: raw.votes.find(v => v.rule === id && v.pid === p.id) }));
const approvedRules = () => Rules.PROPOSALS.filter(r => votesFor(r.id).every(v => v.vote?.yes)).map(r => r.id);
const rejectedRules = () => Rules.PROPOSALS.filter(r => votesFor(r.id).some(v => v.vote && !v.vote.yes)).map(r => r.id);
const params = () => Rules.paramsFor(rejectedRules(), approvedRules());
/* Ratificado: los cuatro votaron todo y la calibración tiene 4/4 */
const ratified = () => approvedRules().includes('calibracion') && Rules.PROPOSALS.every(r => votesFor(r.id).every(v => v.vote));
const byDate = (a, b) => a.date.localeCompare(b.date) || (a.seq || 0) - (b.seq || 0);
const measures = pid => raw.measurements.filter(m => m.pid === pid && m.date).sort(byDate);
function bodyOf(pid) {
  const ms = measures(pid), ini = ms.filter(m => m.phase === 'inicial').pop(), pre = ms.filter(m => m.phase === 'preliminar').pop(), base = ini || pre;
  const later = ms.filter(m => (m.phase === 'control' || m.phase === 'final') && base && m.date > base.date), fin = later.filter(m => m.phase === 'final').pop(), now = fin || later.pop();
  const Q = params(), c = cfg(), rdIni = !ini || Rules.readingsOk(ini, Q), rdNow = !now || now.phase !== 'final' || Rules.readingsOk(now, Q), sc = ini && now && rdIni && rdNow ? Rules.body(ini, now, Q) : null;
  const official = !!(sc && sc.total != null && fin && ini.verified && fin.verified && ini.date >= c.initFrom && ini.date <= c.initTo && fin.date >= c.finalFrom && fin.date <= c.finalDate);
  const why = !ini ? 'Falta la medición inicial oficial' : !rdIni ? 'La inicial necesita tres lecturas de cada prueba' : !now ? 'Falta el primer control' : !rdNow ? 'La final necesita tres lecturas de cada prueba' : sc.total == null ? 'Faltan medidas: ' + sc.missing.map(k => IND.find(i => i[0] === k)[1].toLowerCase()).join(', ') : '';
  return { ms, ini, pre, base, now, latest: now || base, sc, official, why };
}
function actState(a) {
  const c = cfg(), v = ROSTER.map(p => raw.approvals.find(x => x.aid === a.id && x.pid === p.id && x.rev === a.rev));
  const yes = v.filter(x => x?.yes).length, last = v.reduce((m, x) => x && x.date > m ? x.date : m, '');
  const o = { yes, votes: v, eligible: false };
  if (a.cancelled) return { ...o, k: 'cancelada', label: 'Cancelada', cls: 'mut' };
  if (a.reported && !a.date) return { ...o, k: 'datos', label: 'Por confirmar: falta la fecha y la evidencia', cls: 'warn' };
  if (v.some(x => x && !x.yes)) return { ...o, k: 'rechazada', label: 'Rechazada', cls: 'badc' };
  if (a.date < c.sportStart || a.date > c.finalDate) return { ...o, k: 'fuera', label: 'Fuera del periodo', cls: 'badc' };
  if (yes < 4) return { ...o, k: 'propuesta', label: `Por confirmar: ${yes} de 4 votos a favor`, cls: 'warn' };
  if (last > a.date && !(a.date < c.appStart && params().priorEvents)) return { ...o, k: 'tardia', label: a.date < c.appStart ? 'Falta aceptar la regla de eventos ya realizados' : 'Aprobada después del evento', cls: a.date < c.appStart ? 'warn' : 'badc' };
  if (!a.result) return { ...o, k: 'aprobada', label: a.date > today() ? 'Aprobada' : 'Falta el resultado', cls: a.date > today() ? 'ok' : 'warn' };
  if (!a.verifiedBy) return { ...o, k: 'verificar', label: 'Por verificar', cls: 'warn' };
  return { ...o, k: 'verificada', label: 'Verificada', cls: 'ok', eligible: true };
}
const acts = pid => raw.activities.filter(a => (a.date || a.reported) && Catalog.byKey(a.key) && (!pid || a.pid === pid)).map(a => { const c = Catalog.byKey(a.key); return { ...a, date: a.date || '', c, type: c.type, format: c.format, base: c.base, st: actState(a) }; });
const sportOf = pid => Rules.sport(acts(pid).map(a => ({ ...a, eligible: a.st.eligible })), params());
/* ok: verificada. wait: ya se hizo y falta confirmarla. plan: aún no ocurre. no: ya no puede puntuar. */
function stage(a) {
  if (a.st.eligible) return 'ok';
  const k = a.st.k, prior = k === 'datos' || a.date < cfg().appStart;
  if (['cancelada', 'rechazada', 'fuera'].includes(k) || (prior ? rejectedRules().includes('previos') : !(k === 'aprobada' || k === 'verificar' || (k === 'propuesta' && a.date >= today())))) return 'no';
  return k === 'datos' || a.result || a.date < today() ? 'wait' : 'plan';
}
const DONE = { outcome: 'completed', planned: 3, played: 3 };
/* Puntos verificados, por confirmar y cupos usados. Lo que falta confirmar se cuenta como completado y sin podio. */
function tally(pid) {
  const list = acts(pid).map(a => ({ ...a, stage: stage(a) })), all = Rules.sport(list.map(a => ({ ...a, eligible: a.stage === 'ok' || a.stage === 'wait', result: a.result || DONE })), params()), ok = sportOf(pid), used = {};
  all.rows.forEach(r => { if (r.ordinal) { const k = list.find(a => a.id === r.id).key; used[k] = (used[k] || 0) + 1; } });
  return { list, ok: ok.points, wait: all.points - ok.points, sum: all.points, raw: all.raw, used, rows: Object.fromEntries(all.rows.map(r => [r.id, r])) };
}
function standings() {
  const list = people().map(p => { const b = bodyOf(p.id), s = sportOf(p.id), t = b.sc?.total; return { p, b, s, t: tally(p.id), raw: s.raw, total: p.withdrawn || t == null ? null : Rules.r2(t + s.points) }; });
  return Rules.rank(list, params()).sort((a, b) => (a.p.withdrawn ? 1 : 0) - (b.p.withdrawn ? 1 : 0) || (a.pos || 9) - (b.pos || 9) || b.t.raw - a.t.raw);
}
const definitive = st => ratified() && st.filter(x => !x.p.withdrawn).every(x => x.b.official) && !acts().some(a => ['propuesta', 'aprobada', 'verificar', 'datos'].includes(a.st.k)) && today() >= cfg().finalDate;
function paceOf(pid, k) {
  const b = bodyOf(pid), p = person(pid), g = p.goals?.[k];
  return { ...Rules.pace(b.base?.[k], b.latest?.[k], g, b.base?.date, b.latest?.date, cfg().finalDate), goal: g, from: b.base?.[k], now: b.latest?.[k] };
}
const PACE = { done: ['Objetivo cumplido', 'ok', 'check'], ok: ['En ritmo', 'ok', 'up'], behind: ['Atrasado', 'warn', 'clock'], away: ['Se aleja del objetivo', 'badc', 'alert'], start: ['Punto de partida', 'mut', 'flag'], none: ['Sin objetivo', 'mut', 'flag'] };

/* ---------- piezas ---------- */
const P = { home: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z', body: 'M12 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM5 10c4 1.500 10 1.500 14 0M9.500 11v11M14.500 11v11M9.500 16h5', flag: 'M5 22V3h12l-2 4.500L17 12H5', group: 'M8 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2 20c0-3.500 2.500-6 6-6s6 2.500 6 6M16 4.500a3.500 3.500 0 0 1 0 6.500M17 14.500c3 .5 5 2.500 5 5.500', sim: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M4 12.500l5.500 5.500L20 7', up: 'M4 17l6-6 4 4 6-8M15 7h5v5', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2', alert: 'M12 3l10 18H2zM12 10v5M12 18v.01', cup: 'M7 4h10v6a5 5 0 0 1-10 0zM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 15v4M8 21h8', run: 'M14 5a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM6 10l4-3 4 1-3 6 4 3v5M11 14l-2 4H5M14 8l2 3h4', wave: 'M2 9c3-3 5-3 7 0s4 3 6 0 4-3 7 0M2 16c3-3 5-3 7 0s4 3 6 0 4-3 7 0', gym: 'M2 12h20M6 7v10M18 7v10M3 9.500v5M21 9.500v5', bike: 'M6 20a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM18 20a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM6 16l4-8h5l3 8M9 11h7M14 5h3', ball: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8l4 3-1.500 4.500h-5L8 11zM12 3v5M16 11l5-1M14.500 15.500L17 20M9.500 15.500L7 20M8 11l-5-1', racket: 'M14 15a6.500 6.500 0 1 0-5-5c.5 3 2 4.500 5 5zM9.500 14.500L3 21M11 6l7 7M9 9l6 6M14 4l5 5', belt: 'M2 8h20v4H2zM10 12l-4 9M14 12l4 9M10 8h4v5h-4z', mount: 'M2 20L9 7l4 7 3-4 6 10z', star: 'M12 3l2.800 5.800 6.200.900-4.500 4.400 1.100 6.300-5.600-3-5.600 3 1.100-6.300L3 9.700l6.200-.900z', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.500-6 8-6s8 2 8 6', file: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4', ruler: 'M3 16L16 3l5 5L8 21zM8 11l2.500 2.500M12 7l2.500 2.500' };
/* Cada módulo tiene su color: guía el menú, los encabezados y las gráficas de esa pantalla */
const MOD = { inicio: '#2ef2c8', cuerpo: '#ff7ab2', retos: '#ff9a4d', grupo: '#5cc4ff', simular: '#a996ff', reglas: '#2ef2c8' };
const ic = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const av = (p, x = '', tag = 'span') => { const u = Store.fileUrl(p.photo); return `<${tag} class="av" style="--c:${p.color}" ${x}>${u ? `<img src="${h(u)}" alt="">` : h(p.name.slice(0, 2))}</${tag}>`; };
const st = ([t, c, i]) => `<span class="st ${c}">${ic(i)}${t}</span>`;
const btn = (t, act, c = '', i = '') => `<button class="btn ${c}" data-act="${h(act)}">${i ? ic(i) : ''}${t}</button>`;
const val = (m, k) => m?.[k] == null ? '—' : `${fmt(m[k], METRICS[k].dec)} <small>${METRICS[k].unit}</small>`;
const delta = (a, b, k) => a == null || b == null ? '' : (d => (d > 0 ? '+' : d < 0 ? '−' : '±') + fmt(Math.abs(d), 2) + ' ' + (k === 'bf' ? 'pp' : METRICS[k].unit))(Rules.r2(b - a));
const empty = (t, b = '') => `<p class="mut">${t}</p>${b ? `<div class="row" style="margin-top:14px">${b}</div>` : ''}`;
const tabs = (cur, act, items) => `<div class="chips" role="group">${items.map(([k, t]) => `<button aria-pressed="${k === cur}" data-act="${act}:${k}">${t}</button>`).join('')}</div>`;
const pTabs = cur => tabs(cur, 'who', people().map(p => [p.id, av(p) + h(p.name)]));
const fullDate = d => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x).toLocaleDateString('es-EC', { day: 'numeric', month: 'long', year: 'numeric' }); };

/* Cuenta regresiva a medianoche de Guayaquil (UTC−5) */
function left(date) {
  const now = new Date(Date.now() - 5 * 36e5), [y, m, d] = date.split('-').map(Number), end = Date.UTC(y, m - 1, d);
  if (now >= end) return null;
  let mo = (y - now.getUTCFullYear()) * 12 + m - 1 - now.getUTCMonth();
  const at = n => { const t = new Date(now), dd = t.getUTCDate(); t.setUTCDate(1); t.setUTCMonth(t.getUTCMonth() + n); t.setUTCDate(Math.min(dd, new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate())); return +t; };
  while (mo > 0 && at(mo) > end) mo--;
  let r = end - at(mo); const f = u => { const q = Math.floor(r / u); r -= q * u; return q; };
  return [[mo, 'mes', 'meses'], [f(864e5), 'día', 'días'], [f(36e5), 'hora', 'horas'], [f(6e4), 'min', 'min'], [f(1e3), 'seg', 'seg']];
}
const MES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const two = n => String(n).padStart(2, '0'), many = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const leftText = l => l[0][0] ? `${many(l[0][0], 'mes', 'meses')} y ${many(l[1][0], 'día', 'días')}` : many(l[1][0], 'día', 'días'), clockText = l => `${two(l[2][0])}:${two(l[3][0])}:${two(l[4][0])}`;
const count = date => { const l = left(date), [y, m, d] = date.split('-'); return `<div class="cut" data-count="${date}"><div class="leaf" aria-hidden="true"><i>${MES[m - 1]}</i><b>${+d}</b><small>${y}</small></div><div role="timer">${l ? `<small>Faltan</small><b class="lt">${leftText(l)}</b><span class="ck num">${clockText(l)}</span><small>horas, minutos y segundos</small>` : '<b class="lt">Llegó el día</b>'}</div></div>`; };
/* Una marca por punto: llenas las verificadas, rayadas las que faltan confirmar */
const ticks = (max, ok, wait = 0, c = '') => `<div class="ticks" style="${c ? `--c:${c};` : ''}--n:${max}" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i class="${i < Math.round(ok) ? 'on' : i < Math.round(ok + wait) ? 'w' : ''}" style="--i:${i}"></i>`).join('')}</div>`;
function roadmap(c) {
  const m = [[c.sportStart, 'Arranque'], [c.initFrom, 'Primera medición oficial'], [c.finalDate, 'Fecha de corte'], [c.tripFrom, 'Viaje a Río']], a = Date.parse(m[0][0]), z = Date.parse(m[3][0]), at = d => Math.max(0, Math.min(100, (Date.parse(d) - a) / (z - a) * 100)), T = today();
  return `<div class="road" style="--p:${at(T)}%"><div class="line"><i></i></div><span class="now" style="left:${at(T)}%"></span>${m.map(([d, t], i) => `<div class="stop ${d <= T ? 'past' : ''} ${i === 3 ? 'end' : i < 2 ? 'first' : ''}" style="left:${at(d)}%"><b>${t}</b><small>${day(d)}</small></div>`).join('')}</div>`;
}
const daysTo = d => Math.round((Date.parse(d) - Date.parse(today())) / 864e5);

/* ---------- pendientes ---------- */
function todo(pid) {
  const b = bodyOf(pid), c = cfg(), t = [], p = person(pid), T = today();
  if (!b.ini) t.push(['alert', T > c.initTo ? 'badc' : 'warn', `Tu primera medición oficial es del ${day(c.initFrom)} al ${day(c.initTo)}`, T > c.initTo ? 'La fecha ya pasó. Sin ella no hay puntaje corporal.' : 'Desde ahí se comparan tus medidas.', 'dlg:guide', 'Cómo medir']);
  else if (!Rules.isComplete(b.ini) || !Rules.readingsOk(b.ini, params())) t.push(['ruler', 'warn', 'Tu inicial está incompleta', 'Lleva tres lecturas de bioimpedancia, cintura y pliegue.', 'dlg:measure:' + b.ini.id, 'Completar']);
  Rules.PROPOSALS.filter(r => !raw.votes.some(v => v.rule === r.id && v.pid === pid)).slice(0, 1).forEach(() => { const n = Rules.PROPOSALS.filter(r => !raw.votes.some(v => v.rule === r.id && v.pid === pid)).length; t.push(['check', 'warn', n === 1 ? 'Tienes 1 regla por votar' : `Tienes ${n} reglas por votar`, 'Son las reglas del reto. Se cierran cuando los cuatro votan.', 'go:reglas', 'Votar']); });
  const vote = acts().filter(a => a.st.k === 'propuesta' && !a.st.votes[ROSTER.findIndex(x => x.id === pid)]);
  if (vote.length) t.push(['flag', 'warn', vote.length === 1 ? `Aprueba o rechaza ${h(vote[0].name)}` : `${vote.length} retos esperan tu voto`, [...new Set(vote.map(a => `${h(a.name)} de ${h(person(a.pid).name)}`))].join(', '), 'reg', 'Votar']);
  acts().filter(a => a.st.k === 'verificar' && a.pid !== pid).forEach(a => t.push(['check', 'warn', `Verifica el resultado de ${h(person(a.pid).name)}`, h(a.name), 'go:retos', 'Revisar']));
  acts(pid).filter(a => a.st.k === 'datos').forEach(a => t.push(['flag', 'warn', `Completa los datos de ${h(a.name)}`, 'Con la fecha y la evidencia el grupo puede confirmar tus puntos.', 'dlg:activity:' + a.id, 'Completar']));
  acts(pid).filter(a => a.date && !a.result && a.date <= T && stage(a) === 'wait').forEach(a => t.push(['flag', 'warn', `Sube la foto de ${h(a.name)}`, `Del ${day(a.date)}. Sin prueba no se confirman tus puntos.`, 'dlg:result:' + a.id, 'Registrar']));
  if (!Object.values(p.goals || {}).some(v => v != null)) t.push(['flag', 'mut', 'Define tus objetivos', 'Con ellos la app te dice si vas en ritmo o atrasado.', 'dlg:goals', 'Definir']);
  Object.keys(METRICS).forEach(k => { const x = paceOf(pid, k); if (x.state === 'behind' || x.state === 'away') t.push([PACE[x.state][2], PACE[x.state][1], `${METRICS[k].name}: ${PACE[x.state][0].toLowerCase()}`, `Llevas ${fmt(Math.max(0, x.done) * 100, 0)} % del cambio; a ritmo parejo sería ${fmt(x.expected * 100, 0)} %.`, 'go:cuerpo', 'Ver']); });
  return t;
}
const todoList = t => `<ul class="list">${t.map(x => `<li><span class="${x[1]}" style="width:24px;flex:none">${ic(x[0])}</span><div class="g"><b style="font-weight:600">${x[2]}</b><br><small>${x[3]}</small></div><button class="link" data-act="${h(x[4])}">${x[5]}</button></li>`).join('')}</ul>`;

/* ---------- puntos ---------- */
const pts = n => `${fmt(n, 2)} ${n === 1 ? 'punto' : 'puntos'}`;
const cell = (t, ok, wait, max, none) => `<div><span class="k">${t}</span>${ok == null ? `<b class="mut">—</b><small>${none}</small>` : !ok && wait ? `<b class="warn">${fmt(wait, 2)}</b><small class="warn">por confirmar</small>` : `<b>${fmt(ok, 2)}</b><small>${wait ? `<span class="warn">+${fmt(wait, 2)} por confirmar</span>` : 'de ' + max}</small>`}</div>`;
function board(all) {
  return all.map(x => { const c = x.b.sc?.total; return `<div class="pt ${all.some(y => y.pos) ? '' : 'np'}"><span class="pos num">${x.pos || '–'}</span>${av(x.p, `data-act="see:${x.p.id}" aria-label="Ver a ${h(x.p.name)}"`, 'button')}<div class="who"><h3>${h(x.p.name)}${x.tie ? ' <span class="tag">Empate</span>' : ''}</h3>${x.p.withdrawn ? '<small>Retirado del reto</small>' : ''}</div>
    <div class="cells num">${cell('Medidas', c, 0, 75, x.b.ini ? 'Falta otra medición' : 'Desde enero')}${cell('Deportes', x.t.ok, x.t.wait, 25)}${cell('Total', c == null ? x.t.ok : x.total ?? 0, x.t.wait, 100)}</div>
    <div class="stack" style="--c:${x.p.color}"><i style="width:${c || 0}%"></i><i style="width:${x.t.ok}%"></i><i class="w" style="width:${x.t.wait}%"></i></div></div>`; }).join('');
}
const slots = n => `<span class="slots" role="img" aria-label="${Math.min(n, 2)} de 2 veces usadas">${[0, 1].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
const nextText = (c, n) => n === 0 ? `Da ${c.base} puntos, hasta dos veces` : n === 1 ? `Ya la hiciste una vez. Te da ${c.base} puntos una vez más` : c.type === 'competicion' ? 'Ya la hiciste dos veces. Ahora solo suma si quedas entre los tres primeros' : 'Ya la hiciste dos veces. Ya no suma más';
/* Nombre corto y detalle de una categoría, para quien no conoce el reglamento */
const plain = c => { const m = c.modality.match(/^([^(]+)\((.+)\)$/); const t = (m ? m[1] : c.modality).trim(); return { t: c.discipline === 'Running urbano' && /^\d/.test(t) ? 'Carrera de ' + t : t, d: m ? m[2][0].toUpperCase() + m[2].slice(1) : '' }; };
const DISC = { 'Running urbano': ['Carreras en ciudad', 'run'], 'Trail running': ['Carreras de montaña', 'mount'], HYROX: ['HYROX', 'gym'], 'Triatlón': ['Triatlón', 'star'], 'Duatlón': ['Duatlón', 'star'], 'Acuatlón': ['Acuatlón', 'star'], 'Natación en piscina': ['Natación en piscina', 'wave'], 'Natación en aguas abiertas': ['Natación en mar o lago', 'wave'], 'Ciclismo de ruta': ['Ciclismo de ruta', 'bike'], CrossFit: ['CrossFit', 'gym'], 'Jiu-jitsu y artes marciales': ['Artes marciales', 'belt'], 'Deportes colectivos': ['Deportes de equipo', 'ball'], 'Deportes de raqueta': ['Deportes de raqueta', 'racket'], 'Montañismo y trekking': ['Montaña y trekking', 'mount'], 'Apnea en aguas abiertas': ['Apnea', 'wave'] };
function myslots(t) {
  const k = Object.keys(t.used); if (!k.length) return empty('Aún no tienes retos. Cada categoría da puntos hasta dos veces.');
  return `<ul class="list">${k.map(q => { const c = Catalog.byKey(q); return `<li><div class="g"><b style="font-weight:600">${plain(c).t}</b><br><small>${nextText(c, t.used[q])}</small></div>${slots(t.used[q])}</li>`; }).join('')}</ul>`;
}
const HOW = () => [['Por participar', 'De 2 a 15 puntos. Mientras más exigente la actividad, más puntos.'], ['Por quedar entre los primeros', 'Primer lugar +3. Segundo o tercero +1. Deben competir cinco o más.'], ['Hasta dos veces', 'Cada categoría da puntos dos veces. Desde la tercera, solo si quedas entre los tres primeros.'], ['Máximo 25', 'Lo que pase de 25 no suma, pero sirve para desempatar.'], ['Montaña y apnea', `No hay premio por puesto.${params().abandonPoints ? ` Si la salida empezó y regresan por seguridad, vale ${params().abandonPoints} punto.` : ''}`], ['Para que cuente', 'Los cuatro la aprueban antes, subes una foto y otra persona la confirma.']];

/* Insignias de participación. No dan puntos ni premian cambios corporales. */
function badges(pid) {
  const p = person(pid), ok = acts(pid).filter(a => a.st.eligible), rows = sportOf(pid).rows, b = bodyOf(pid);
  return [['user', 'Perfil listo', 'Foto y objetivos', p.photo && Object.values(p.goals || {}).some(v => v != null)], ['ruler', 'Primera medición', 'Tienes una medición', b.ms.length], ['check', 'Inicial oficial', 'Completa y verificada', b.ini?.verified && Rules.isComplete(b.ini) && Rules.readingsOk(b.ini, params())], ['group', 'Reglas votadas', 'Votaste todas', Rules.PROPOSALS.every(r => raw.votes.some(v => v.rule === r.id && v.pid === pid))], ['flag', 'Primer reto', 'Uno verificado', ok.length], ['star', 'Tres disciplinas', 'Distintas y verificadas', new Set(ok.map(a => a.c.discipline)).size >= 3], ['mount', 'Expedición', 'Montaña o apnea', ok.some(a => a.type === 'expedicion' && a.result.outcome === 'completed')], ['cup', 'Podio', 'Primero, segundo o tercero', rows.some(r => r.bonus)]].map(([i, t, d, on]) => ({ i, t, d, on: !!on }));
}
const badgeGrid = l => `<ul class="bdg">${l.map(x => `<li class="${x.on ? 'on' : ''}"><span>${ic(x.i)}</span><b>${x.t}</b><small>${x.on ? 'Conseguida' : x.d}</small></li>`).join('')}</ul>`;
const TROPHY = `<svg class="trophy" viewBox="0 0 160 170" aria-hidden="true"><defs><linearGradient id="tg" x1="0" x2="1"><stop offset="0" stop-color="#d98a12"/><stop offset=".35" stop-color="#ffc247"/><stop offset=".55" stop-color="#fff4d6"/><stop offset="1" stop-color="#c97c0c"/></linearGradient></defs><path d="M44 34H20c-4 34 12 52 36 54M116 34h24c4 34-12 52-36 54" fill="none" stroke="url(#tg)" stroke-width="10" stroke-linecap="round"/><path d="M40 18h80c2 46-8 82-40 88-32-6-42-42-40-88z" fill="url(#tg)"/><ellipse cx="80" cy="18" rx="40" ry="8" fill="#b06a08"/><path d="M73 104h14l4 26H69z" fill="url(#tg)"/><path d="M52 130h56l6 24H46z" fill="#343b78"/><path d="M52 130h56l1.500 6h-59z" fill="#4a5296"/><use href="#mark" x="58" y="40" width="44" height="34" color="#171b40"/></svg>`;
const ART = {
  medal: '<path d="M38 8h20l10 34-18 10zM82 8H62L52 42l18 10z" fill="#4a5296"/><path d="M38 8h10l14 38-12 6z" fill="#6670bd"/><circle cx="60" cy="74" r="32" fill="url(#gO)"/><circle cx="60" cy="74" r="23" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.500"/><path d="M60 58l5 10.500 11.500 1.500-8.500 8 2.200 11.500L60 84l-10.200 5.500L52 78l-8.500-8L55 68.500z" fill="#fff"/>',
  tape: '<path d="M54 84h58v20H54z" fill="#d9e0ff"/><path d="M66 84v9M76 84v13M86 84v9M96 84v13M106 84v9" stroke="#171b40" stroke-width="3"/><rect x="10" y="24" width="80" height="80" rx="30" fill="url(#gP)"/><circle cx="50" cy="64" r="24" fill="#171b40" opacity=".28"/><circle cx="50" cy="64" r="16" fill="#fff" opacity=".92"/><path d="M50 55v18M41 64h18" stroke="#171b40" stroke-width="3" stroke-linecap="round"/>',
  podium: '<path d="M8 72h34v36H8z" fill="#5a63ad"/><path d="M78 82h34v26H78z" fill="#434b91"/><path d="M42 50h36v58H42z" fill="url(#gB)"/><path d="M8 72l6-6h28v6zM78 82v-6h28l6 6zM42 50l5-6h26l5 6z" fill="#fff" opacity=".28"/><g fill="#fff" font-size="20" font-weight="700" text-anchor="middle"><text x="60" y="78">1</text><text x="25" y="96">2</text><text x="95" y="102">3</text></g><path d="M60 8l4.500 9 10 1.400-7.300 7 1.800 9.900-9-4.700-9 4.700 1.800-9.900-7.300-7 10-1.400z" fill="url(#gO)"/>',
  target: '<circle cx="54" cy="66" r="44" fill="url(#gV)"/><circle cx="54" cy="66" r="31" fill="#fff" opacity=".92"/><circle cx="54" cy="66" r="19" fill="url(#gV)"/><circle cx="54" cy="66" r="7" fill="#fff"/><path d="M54 66L98 22" stroke="#171b40" stroke-width="5" stroke-linecap="round"/><path d="M92 28l2-18 10-6 2 12 12 2-6 10z" fill="url(#gO)"/>',
  ticket: '<g transform="rotate(-10 60 60)"><path d="M6 32h108v18a10 10 0 0 0 0 20v18H6V70a10 10 0 0 0 0-20z" fill="url(#gT)"/><path d="M80 36v48" stroke="#171b40" stroke-width="2.500" stroke-dasharray="4 5"/><path d="M18 62l12-2 14-18h7l-7 18 14-1c6 0 6 6 0 6l-14-1 7 18h-7L30 66l-12-1z" fill="#171b40"/><text x="97" y="66" text-anchor="middle" font-size="15" font-weight="700" fill="#171b40">RÍO</text></g>',
};
const art = n => `<svg class="art" viewBox="0 0 120 120" aria-hidden="true">${ART[n]}</svg>`;
const tile = (view, t, big, sub, go, a) => `<button class="tile" style="--m:${MOD[view]}" data-act="go:${view}"><span class="tt">${t}</span>${art(a)}<span class="big num">${big}</span><span class="sub">${sub}</span><span class="go">${go}</span></button>`;
/* Los 100 puntos del reto en sus dos partes, siempre con nombre y máximo */
const scoreBar = (body, sport, wait = 0) => `<div class="score"><div style="flex:3"><div class="bar"><i style="width:${(body || 0) / 75 * 100}%"></i></div><b>Medidas</b><span>${fmt(body || 0, 2)} de 75</span></div><div style="flex:1.35"><div class="bar two"><i style="width:${sport * 4}%"></i><i class="w" style="width:${wait * 4}%"></i></div><b>Deportes</b><span>${fmt(sport + wait)} de 25</span></div></div>`;
const reasons = T => T.list.filter(a => T.rows[a.id]?.points && (a.stage === 'ok' || a.stage === 'wait')).map(a => `${pts(T.rows[a.id].points)} por ${h(a.name)}${a.date ? `, del ${day(a.date)}` : ''}${a.stage === 'wait' ? ' (por confirmar)' : ''}`);
const GAIN = P => ({ bfDrop: ['Bajar tu % de grasa', `${fmt(P.bfPerPp)} puntos por cada 1 % que bajes`], bfRange: ['Terminar con poca grasa', 'De 4 a 15 puntos, según tu % final'], ffm: ['Conservar tu músculo', '15 si no pierdes masa sin grasa'], waist: ['Reducir tu cintura', `${fmt(P.waistPerCm)} puntos por cada cm`], fold: ['Reducir tu pliegue abdominal', `${fmt(P.foldPerMm)} puntos por cada mm`] });
const TOOLS = { bfDrop: 'Máquina RENPHO', bfRange: 'Máquina RENPHO', ffm: 'Máquina RENPHO', waist: 'Cinta métrica, ISAK', fold: 'Plicómetro, ISAK' };
const bodyPoints = (sc, b) => `<section class="card"><div class="head"><h2>Puntos por medidas: ${fmt(sc?.total || 0, 2)} de 75</h2></div><p class="s" style="margin:-6px 0 16px">${sc?.total == null ? `Se comparan dos mediciones: la primera y la última. ${b.ini ? 'Falta la siguiente para empezar a sumar.' : `La primera oficial es del ${day(cfg().initFrom)} al ${day(cfg().initTo)}.`}` : 'Se comparan tu primera medición oficial y la última. Cada fila vale hasta 15.'}</p><div class="five">${Object.entries(GAIN(params())).map(([k, [t, d]]) => `<div><b class="big num">${sc?.[k] == null ? '0' : fmt(sc[k], 2)} <small>de 15</small></b><div class="bar"><i style="width:${(sc?.[k] || 0) / 15 * 100}%"></i></div><h3>${t}</h3><small>${d}.<br>Se mide con: ${TOOLS[k].toLowerCase().replace('renpho', 'RENPHO').replace('isak', 'ISAK')}.</small></div>`).join('')}</div></section>`;


/* ---------- pantallas ---------- */
const VIEWS = {
  inicio() {
    const p = person(S.me), c = cfg(), all = standings(), r = all.find(x => x.p.id === S.me), t = todo(S.me), sc = r.b.sc, T = r.t, why = reasons(T), total = Rules.r2((sc?.total || 0) + T.sum), rio = S.clock === 'rio';
    const top = Math.max(...all.map(x => (x.b.sc?.total || 0) + x.t.sum)), lead = all.filter(x => !x.p.withdrawn && (x.b.sc?.total || 0) + x.t.sum === top), names = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0] || '';
    return { title: `Hola, ${h(p.name)}`, sub: 'Este es tu resumen del reto.', html: `
    <section class="card hero c7"><div class="ht"><div><h2>Tu puntaje del reto</h2><p class="total num"><b>${fmt(total, 2)}</b> de 100 puntos</p></div>${TROPHY}</div>
      <div class="why">${why.length ? `<b>¿De qué son?</b> ${why.slice(0, 3).join('. ')}${why.length > 3 ? ` y ${why.length - 3} más` : ''}.` : 'Aún no tienes puntos. Sumas con retos deportivos y con tus medidas.'}${T.wait ? ` Se confirman cuando los cuatro aprueban el reto y alguien revisa la foto.` : ''}</div>
      ${scoreBar(sc?.total, T.ok, T.wait)}
      <div class="row">${btn('¿Cómo funciona?', 'dlg:how', 'dark')}${T.wait ? btn('Ver qué falta confirmar', 'reg', 'ghost') : btn('Proponer un reto', 'dlg:activity', 'ghost')}</div></section>
    <section class="card c5 clock"><div><h2>${rio ? 'Viaje a Río' : 'Fecha de corte del reto'}</h2><p class="s" style="margin-top:4px">${rio ? 'Volamos del 21 al 29 de mayo.' : 'Ese día es la última medición y se cierran los puntos.'}</p></div>${count(rio ? c.tripFrom : c.finalDate)}${tabs(S.clock || 'final', 'clock', [['final', 'Fecha de corte'], ['rio', 'Viaje a Río']])}</section>
    ${tile('retos', 'Puntos por deportes', `${T.sum} <small>de 25</small>`, 'Carreras, torneos, montaña y apnea.', 'Ver mis retos', 'medal')}
    ${tile('cuerpo', 'Puntos por medidas', `${fmt(sc?.total || 0, 2)} <small>de 75</small>`, sc?.total == null ? r.b.ini ? 'Falta tu siguiente medición.' : `Empiezan con la medición del ${day(c.initFrom)} al ${day(c.initTo)}.` : 'Grasa, músculo, cintura y pliegue.', 'Ver mis medidas', 'tape')}
    ${tile('grupo', 'Quién va ganando', top ? h(lead.length > 2 ? `Empate de ${lead.length}` : names(lead.map(x => x.p.name))) : 'Nadie aún', top ? `${lead.length > 1 ? names(lead.map(x => h(x.p.name))) + ' tienen' : 'Tiene'} ${pts(top)}.` : 'Todos están en cero.', 'Ver el ranking', 'podium')}
    ${tile('simular', 'Simulador', '¿Y si…?', 'Prueba un reto y mira cuántos puntos te daría.', 'Probar', 'target')}
    <section class="card c7"><div class="head"><h2>Puntos de los cuatro</h2><button class="link" data-act="go:grupo">Ver el ranking</button></div>${board(all)}</section>
    <section class="card c5"><div class="head"><h2>Lo que te toca hacer</h2></div>${t.length ? todoList(t) : empty('Estás al día. No tienes nada pendiente.')}</section>
    <section class="card c5 prize"><div><h2>El premio: tu vuelo a Río</h2><p class="s">Quien termine con más puntos no paga su vuelo, de cerca de $${fmt(c.flight)}. Lo pagan los otros tres, unos $${fmt(c.flight / 3, 0)} cada uno.</p></div>${art('ticket')}</section>
    <section class="card c7"><div class="head"><h2>Tus insignias</h2><small>${(q => `${q.filter(x => x.on).length} de ${q.length}`)(badges(S.me))}. Son un reconocimiento, no dan puntos</small></div>${badgeGrid(badges(S.me))}</section>
    <section class="card"><h2>Fechas del reto</h2>${roadmap(c)}</section>` };
  },
  cuerpo() {
    const id = S.who || S.me, p = person(id), b = bodyOf(id), m = b.latest, mine = id === S.me, sm = [...b.ms].reverse().find(q => q.seg?.[S.bodyMode]?.pct), seg = sm?.seg[S.bodyMode], kg = seg?.kg || {}, pct = seg?.pct || {}, x = paceOf(id, S.metric), M = METRICS[S.metric], from = b.base && b.base !== m ? b.base : null;
    const Z = S.zone || 't', zn = SEG.find(q => q[0] === Z)[1];
    const cell = k => `<div class="z ${Z === k ? 'sel' : ''}" data-act="zone:${k}"><dt>${SEG.find(s => s[0] === k)[1]}</dt><dd>${kg[k] == null ? '—' : fmt(kg[k], 2) + ' <small>kg</small>'}</dd><small>${pct[k] == null ? '' : fmt(pct[k], 0) + ' %'}</small></div>`;
    const met = k => `<div class="m"><dt>${METRICS[k].short}</dt><dd>${val(m, k)}</dd><small>${m?.[k] == null ? 'Sin medir' : from ? delta(from[k], m[k], k) : ''}</small><small class="src">${TOOL[k]}, ISAK</small></div>`;
    return { title: mine ? 'Tus medidas' : `Medidas de ${h(p.name)}`, sub: m ? `Última medición: ${fullDate(m.date)}, ${PHASE[m.phase].toLowerCase()}.` : 'Todavía no hay mediciones.', act: mine ? btn('Agregar medición', 'dlg:measure', '', 'plus') : '', html: `
    <div class="card" style="background:none;padding:0">${pTabs(id)}</div>
    <section class="card c7"><div class="head">${tabs(S.bodyMode, 'bodyMode', [['muscle', 'Músculo'], ['fat', 'Grasa']])}${tabs(S.side || 'front', 'side', [['front', 'Frente'], ['back', 'Espalda']])}</div>
      <div class="body3"><dl class="col">${cell('bi')}${met('waist')}${cell('pi')}</dl>${Charts.figure(pct, S.bodyMode, m, { back: S.side === 'back', zone: Z, tap: true })}<dl class="col">${cell('bd')}${met('fold')}${cell('pd')}</dl></div>
      <div class="chips" role="group" aria-label="Zona" style="margin-top:14px">${SEG.map(([k, t]) => `<button aria-pressed="${k === Z}" data-act="zone:${k}">${t}</button>`).join('')}</div>
      <div class="zonebox"><div><small>${zn}, ${S.bodyMode === 'fat' ? 'grasa' : 'músculo'}</small><b>${kg[Z] == null ? 'Sin dato' : fmt(kg[Z], 2) + ' <small>kg</small>'}</b></div>${pct[Z] == null ? '' : `<div style="flex:1"><small>${fmt(pct[Z], 0)} % del estándar del equipo</small><div class="scale"><i style="width:${Math.min(100, pct[Z] / 2.5)}%"></i><u></u></div></div>`}</div>
      <p class="s" style="margin-top:12px">Referencial, no puntúa. ${sm ? `Fuente: ${h(srcOf(sm, 'bf'))}, ${fullDate(sm.date)}. ` : ''}El equipo mide cinco zonas, no cada músculo por separado. La marca blanca es el 100 %.</p></section>
    <div class="c5 col2"><section class="card"><h2 style="margin-bottom:14px">Medidas que dan puntos</h2><div class="stats two">${SCORED.map(k => `<div><b>${val(m, k)}</b><small>${METRICS[k].short}${from && delta(from[k], m[k], k) ? ', ' + delta(from[k], m[k], k) : ''}</small><small class="src">${m?.[k] == null ? k === 'waist' || k === 'fold' ? `Se toma con ${TOOL[k].toLowerCase()}, ISAK` : 'Sin medir' : 'Fuente: ' + h(srcOf(m, k))}</small></div>`).join('')}</div>
      <h3 style="margin:20px 0 4px">Otros datos, no dan puntos</h3><p class="s" style="margin-bottom:10px">${m ? `Fuente: ${h(srcOf(m, 'weight'))}` : 'Sale del informe de bioimpedancia.'}</p><div class="stats"><div><b>${val(m, 'weight')}</b><small>Peso${from ? '<br>' + delta(from.weight, m.weight, 'weight') : ''}</small></div><div><b>${m?.smm == null ? '—' : fmt(m.smm, 2) + ' <small>kg</small>'}</b><small>Músculo esquelético</small></div><div><b>${m?.visceral == null ? '—' : fmt(m.visceral)}</b><small>Grasa visceral</small></div></div>
      <div class="head" style="margin:22px 0 6px"><h2>Frente a ${mine ? 'tus' : 'sus'} objetivos</h2>${mine ? '<button class="link" data-act="dlg:goals">Editar</button>' : ''}</div>
      ${Object.keys(METRICS).map(k => { const q = paceOf(id, k); return q.goal == null ? '' : `<div class="ind"><span>${METRICS[k].name}: ${fmt(q.now, 2)} → <b>${fmt(q.goal, 2)} ${METRICS[k].unit}</b></span>${st(PACE[q.state])}<div class="bar"><i style="width:${Math.max(0, Math.min(1, q.done || 0)) * 100}%"></i><b style="left:${(q.expected || 0) * 99}%"></b></div></div>`; }).join('') || empty('Sin objetivos definidos.')}
      ${Object.values(p.goals || {}).some(v => v != null) ? '<small>La marca blanca es donde estaría a ritmo parejo hasta la final.</small>' : ''}</section><section class="card"><div class="head"><h2>Tendencia: ${M.name.toLowerCase()}</h2>${st(PACE[x.state])}</div>${tabs(S.metric, 'metric', Object.entries(METRICS).map(([k, v]) => [k, v.short]))}
      <div style="margin-top:16px">${b.ms.some(q => q[S.metric] != null) ? '<div class="chart" data-chart="trend"></div>' : empty(`Aún no hay registros de ${M.name.toLowerCase()}.`)}</div>${srcLine(b.ms, S.metric)}</section></div>
    ${bodyPoints(b.sc, b)}
    <section class="card"><div class="head"><h2>Historial de mediciones</h2><button class="link" data-act="dlg:guide">Cómo medir</button></div>${b.ms.length ? `<ul class="list">${[...b.ms].reverse().map(q => `<li class="wrap"><div class="g"><b style="font-weight:600">${fullDate(q.date)}</b><br><small>${PHASE[q.phase]}${q.verified ? `, verificada por ${h(q.evaluator)}` : q.phase === 'preliminar' ? ', no puntúa' : ', sin verificar'}<br>${Object.keys(METRICS).filter(k => q[k] != null).map(k => `${METRICS[k].short} ${fmt(q[k], 2)} ${METRICS[k].unit}`).join(' · ')}<br>Fuente: ${[...new Set(Object.keys(METRICS).filter(k => q[k] != null).map(k => srcOf(q, k)))].map(h).join(' · ')}</small></div><div class="row">${(q.files || []).map((f, i) => Store.fileUrl(f) ? `<a class="link" style="display:flex;align-items:center" href="${h(Store.fileUrl(f))}" target="_blank" rel="noopener">Archivo ${i + 1}</a>` : '').join('')}${q.pid === S.me ? `<button class="link" data-act="dlg:measure:${q.id}">Editar</button>` : q.phase !== 'preliminar' && !q.verified ? `<button class="link" data-act="dlg:verifyM:${q.id}">Verificar</button>` : ''}</div></li>`).join('')}</ul>` : empty('No hay mediciones registradas.')}</section>` };
  },
  retos() {
    const T = Object.fromEntries(ROSTER.map(p => [p.id, tally(p.id)])), head = people().map(p => { const s = T[p.id]; return `<section class="card quad"><div class="row">${av(p)}<div><h3>${h(p.name)}</h3><small>${many(s.list.filter(a => a.stage === 'ok' || a.stage === 'wait').length, 'reto hecho', 'retos hechos')}</small></div></div><p class="big" style="margin:14px 0 8px">${s.sum} <small>de 25</small></p>${ticks(25, s.ok, s.wait, p.color)}${s.wait ? `<small class="warn">${pts(s.wait)} por confirmar</small>` : s.raw > 25 ? `<small>${s.raw} brutos. El excedente solo desempata.</small>` : ''}</section>`; }).join('');
    return { title: 'Retos deportivos', sub: 'Cada carrera, torneo o expedición te da puntos. Máximo 25 por persona.', act: btn('Proponer reto', 'dlg:activity', '', 'plus'), html: `${head}
    <div class="card" style="background:none;padding:0">${tabs(S.tab, 'tab', [['registro', 'Retos registrados'], ['guia', '¿Qué puedo hacer y cuánto vale?']])}</div>${S.tab === 'guia' ? guideView(T) : registry()}` };
  },
  grupo() {
    const all = standings(), def = definitive(all), k = S.cmp, M = METRICS[k], vals = people().map(p => { const b = bodyOf(p.id); return { p, b, v: b.latest?.[k], a: b.base !== b.latest ? b.base?.[k] : null }; }), top = Math.max(...vals.map(v => v.v || 0)) || 1;
    return { title: 'Ranking del grupo', sub: 'Gana quien sume más puntos al llegar a la fecha de corte.', html: `
    <section class="card c7"><div class="head"><h2>Posiciones</h2><span class="tag ${def ? 't' : ''}">${def ? 'Resultado definitivo' : 'Provisional'}</span></div>${board(all)}
      <div class="leg s" style="margin-top:12px"><span><i style="--c:#b4bae0"></i>Medidas, hasta 75</span><span><i style="--c:#b4bae0;opacity:.55"></i>Deportes, hasta 25</span><span><i class="w" style="--c:#b4bae0"></i>Por confirmar</span></div></section>
    <section class="card c5"><h2 style="margin-bottom:12px">¿Van bien con sus objetivos?</h2>${people().map(p => { const g = Object.keys(METRICS).map(q => [q, paceOf(p.id, q)]).filter(q => q[1].goal != null); return `<div class="ind" style="grid-template-columns:44px minmax(0,1fr);align-items:center">${av(p)}<div>${g.length ? g.map(q => `<div class="row" style="justify-content:space-between;gap:4px 10px"><span class="s">${METRICS[q[0]].short}</span>${st(PACE[q[1].state])}</div>`).join('') : `<b style="font-weight:600">${h(p.name)}</b><br><small>Sin objetivos definidos</small>`}</div></div>`; }).join('')}</section>
    <section class="card"><div class="head"><h2>Comparar: ${M.name.toLowerCase()}</h2></div>${tabs(k, 'cmp', Object.entries(METRICS).map(([q, v]) => [q, v.short]))}
      <div class="grid" style="margin-top:18px"><div class="c5" style="align-self:center">${vals.some(v => v.v != null) ? vals.map(v => `<div class="cmp"><span>${h(v.p.name)}</span><div class="bar" style="--c:${v.p.color}"><i style="width:${(v.v || 0) / top * 100}%"></i></div><span class="num"><b>${v.v == null ? '<small>Sin medir</small>' : `${fmt(v.v, 2)} <small>${M.unit}</small>`}</b>${v.a != null ? `<br><small>${delta(v.a, v.v, k)}</small>` : ''}</span></div>`).join('') : empty(`Nadie tiene ${M.name.toLowerCase()} registrada todavía. Se toma en la medición inicial.`)}</div>
      <div class="c7">${vals.some(v => v.v != null) ? `<div class="leg">${vals.map(v => `<span><i style="--c:${v.p.color}"></i>${h(v.p.name)}</span>`).join('')}</div><div class="chart" data-chart="group"></div>` : ''}</div></div>${srcLine(raw.measurements, k)}</section>
    <section class="card"><div class="head"><h2>Reglas del grupo</h2><button class="link" data-act="go:reglas">Ver reglas</button></div><p>${approvedRules().length} de ${Rules.PROPOSALS.length} ya tienen el sí de los cuatro.</p></section>` };
  },
  simular() { return { title: 'Simulador', sub: 'Prueba ideas sin miedo: nada de esto se guarda en el reto ni lo ven los demás.', html: `<div class="card" style="background:none;padding:0">${tabs(S.simTab, 'simTab', [['deporte', 'Con un reto deportivo'], ['total', 'Con mis medidas']])}</div><section class="card c7" id="simIn"></section><section class="card c5" id="simOut" style="align-self:start"></section>`, after: simDraw }; },
  reglas() {
    const c = cfg(), log = [...raw.log].sort((a, b) => b.at - a.at).slice(0, 10);
    return { title: 'Reglas y ajustes', sub: '100 puntos: 75 de composición corporal y 25 de deporte.', html: `
    <section class="card c7"><h2 style="margin-bottom:12px">Reglas por ratificar</h2><p class="s" style="margin-bottom:16px">La app ya calcula con ellas. Si alguien vota no, esa regla vuelve a su valor anterior.</p><ul class="list">${Rules.PROPOSALS.map(r => { const v = votesFor(r.id), mine = v.find(x => x.id === S.me).vote, n = v.filter(x => x.vote?.yes).length; return `<li style="display:block"><h3>${r.title}</h3><p class="s" style="margin:4px 0 10px">${r.text}</p><div class="head" style="margin:0"><div class="row"><span class="vote">${v.map(x => av(x, `title="${h(x.name)}"`).replace('class="av"', `class="av ${x.vote?.yes ? '' : 'no'}"`)).join('')}</span>${n === 4 ? st(['Ratificada', 'ok', 'check']) : v.some(x => x.vote && !x.vote.yes) ? st(['No aceptada: ' + v.filter(x => x.vote && !x.vote.yes).map(x => h(x.name)).join(', '), 'badc', 'x']) : `<small>${n} de 4</small>`}</div><div class="row">${btn(mine?.yes ? 'Votaste sí' : 'Sí', `vote:${r.id}:1`, 'sm ' + (mine?.yes ? '' : 'line'))}${btn(mine && !mine.yes ? 'Votaste no' : 'No', `vote:${r.id}:0`, 'sm line')}</div></div></li>`; }).join('')}</ul></section>
    <section class="card c5"><h2 style="margin-bottom:12px">Fechas y premio</h2><table>${[['Deporte cuenta desde', fullDate(c.sportStart)], ['Medición inicial', `${day(c.initFrom)} al ${day(c.initTo)}`], ['Medición final', `${day(c.finalFrom)} o ${day(c.finalDate)}`], ['Viaje', `${day(c.tripFrom)} al ${day(c.tripTo)}`], ['Premio', `Vuelo del ganador, cerca de $${fmt(c.flight)}, dividido entre los otros tres`], ['Vuelo', 'Valor exacto por confirmar']].map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join('')}</table>
      <p class="note" style="margin-top:14px">Por definir: el día exacto de la final, quién evalúa, si una lesión permite aplazar la final y hasta cuándo valen las actividades extra de un desempate.</p></section>
    <section class="card c7"><h2 style="margin-bottom:10px">Cómo se calcula</h2><table><tr><th>Indicador</th><th>Puntos, máximo 15 cada uno</th></tr>${(q => [['Reducción de grasa', '2,5 por cada punto porcentual'], ['Rango final de grasa', 'Hasta 12 %: 15. Hasta 15 %: 12. Hasta 18 %: 8. Más de 18 %: 4'], ['Masa libre de grasa', '15 si se conserva. Resta 4 por kg perdido después de 0,5 kg'], ['Cintura', '3 por cada cm reducido'], ['Pliegue', `${fmt(q.foldPerMm)} por cada mm reducido`]])(params()).map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table><p class="s" style="margin-top:12px">Son reglas del juego, no metas de salud. Ante una lesión, enfermedad o dato dudoso, la medición se detiene hasta aclararlo.</p></section>
    <section class="card c5"><h2 style="margin-bottom:12px">Tu perfil y los datos</h2><div class="row">${btn('Cómo funciona', 'dlg:how', 'sm line')}${btn('Foto y objetivos', 'dlg:goals', 'sm line')}${btn('Cambiar de persona', 'dlg:who', 'sm line')}${btn('Exportar todo', 'export', 'sm line')}<label class="btn sm line" style="position:relative;cursor:pointer">Importar<input type="file" accept=".json,application/json" data-import style="position:absolute;inset:0;opacity:0;width:100%;cursor:pointer"></label></div>
      <p class="s" style="margin-top:14px">${store?.mode === 'shared' ? 'Los datos se guardan en la base compartida de esta app. Entran las personas a quienes la compartas.' : 'Estás en modo local: los datos quedan solo en este navegador y no se sincronizan. Usa exportar e importar.'} La elección de persona no lleva contraseña.</p></section>
    <section class="card"><h2 style="margin-bottom:12px">Últimos cambios</h2>${log.length ? `<ul class="list">${log.map(l => `<li><span class="g">${h(l.text)}</span><small>${new Date(l.at).toLocaleString('es-EC', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></li>`).join('')}</ul>` : empty('Sin cambios todavía.')}</section>` };
  },
};
function registry() {
  const list = acts(S.filter === 'todos' ? null : S.filter).sort((a, b) => (b.date || '9').localeCompare(a.date || '9')), rows = Object.fromEntries(ROSTER.flatMap(p => sportOf(p.id).rows.map(r => [r.id, r])));
  return `<section class="card"><div class="head">${tabs(S.filter, 'filter', [['todos', 'Todos'], ...people().map(p => [p.id, h(p.name)])])}</div>
    ${list.length ? `<ul class="list">${list.map(a => actRow(a, rows[a.id])).join('')}</ul>` : empty('Todavía no hay retos registrados. Propón el primero: carrera, torneo, cumbre o salida de apnea.', btn('Proponer reto', 'dlg:activity', '', 'plus'))}</section>`;
}
function guideView(T) {
  const id = S.guide || S.me, p = person(id), t = T[id], mine = id === S.me, lv = Object.entries(Catalog.LEVELS), show = i => S.lvl === 'todos' || i.base === +S.lvl;
  return `<section class="card c7"><h2 style="margin-bottom:14px">Cómo se ganan los puntos</h2><dl class="how">${HOW().map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('')}</dl></section>
    <section class="card c5"><div style="margin-bottom:16px">${tabs(id, 'guideOf', people().map(q => [q.id, h(q.name)]))}</div><h2 style="margin-bottom:4px">${mine ? 'Te faltan' : `A ${h(p.name)} le faltan`} ${fmt(25 - t.sum)} puntos para el máximo de 25</h2><p class="s" style="margin-bottom:14px">${t.wait ? `Contando ${pts(t.wait)} por confirmar.` : 'Con lo verificado hasta hoy.'}</p>${myslots(t)}</section>
    <section class="card"><h2 style="margin-bottom:12px">Toca un deporte para ver sus puntos</h2>${tabs(S.lvl, 'lvl', [['todos', 'Todas'], ...lv.map(([n, l]) => [n, `${l[1]} ${l[0]}, ${n}`])])}
    <div style="margin-top:14px">${Catalog.disciplines.map(d => { const it = Catalog.items.filter(i => i.discipline === d.name && show(i)); if (!it.length) return ''; const u = it.reduce((m, i) => m + (t.used[i.key] || 0), 0);
      return `<details class="cat" data-k="${h(d.name)}" ${S.lvl !== 'todos' || u || S.open?.has(d.name) ? 'open' : ''}><summary><span class="row">${ic(DISC[d.name][1])}${DISC[d.name][0]}</span><small>${it.length > 1 ? `${it[0].base} a ${Math.max(...it.map(i => i.base))}` : it[0].base} puntos</small></summary><ul class="list">${it.map(i => { const n = t.used[i.key] || 0; return `<li class="wrap"><span class="lvl">${i.base}</span><div class="g"><b style="font-weight:600">${plain(i).t}</b><br><small>${plain(i).d ? plain(i).d + '<br>' : ''}${Catalog.LEVELS[i.base][1]} ${Catalog.LEVELS[i.base][0]}. ${nextText(i, n)}</small></div>${slots(n)}<button class="link" data-act="simAdd:${i.key}" aria-label="Simular ${i.modality}">Simular</button></li>`; }).join('')}</ul>${d.note ? `<p class="s" style="padding:0 0 12px">${d.note}</p>` : ''}</details>`; }).join('')}</div>
    <p class="note" style="margin-top:14px">En torneos por encuentros cuenta hasta dónde llegas: perder el primero vale 2, el segundo hasta 3 y desde el tercero el puntaje completo. Otro deporte entra si los cuatro lo aprueban.</p></section>`;
}
function actRow(a, r) {
  const p = person(a.pid), mine = a.pid === S.me, my = a.st.votes[ROSTER.findIndex(x => x.id === S.me)], k = a.st.k, R = a.result;
  const res = R && (R.outcome === 'dnf' ? 'No completado' : R.outcome === 'abandoned' ? a.type === 'expedicion' ? 'Regreso por seguridad' : 'No terminado' : a.format === 'torneo' ? `${R.played} de ${R.planned} encuentros` : 'Completado') + (R.place ? `, puesto ${R.place} entre ${R.field}` : '');
  const b = [];
  if (k === 'propuesta' || (k === 'rechazada' && my && !my.yes)) b.push(btn(my?.yes ? 'Aprobaste' : 'Aprobar', `appr:${a.id}:1`, 'sm ' + (my?.yes ? 'line' : '')), !my || my.yes ? btn('Rechazar', `appr:${a.id}:0`, 'sm line') : '');
  if (mine && a.date && a.date <= today() && ['wait', 'plan'].includes(stage(a))) b.push(btn(R ? 'Editar resultado' : 'Registrar resultado', 'dlg:result:' + a.id, 'sm'));
  if (!mine && k === 'verificar') b.push(btn('Verificar', 'verify:' + a.id, 'sm'));
  if (mine && !a.cancelled && k !== 'verificada') b.push(`<button class="link" data-act="dlg:activity:${a.id}">${k === 'datos' ? 'Completar datos' : 'Editar'}</button>`);
  return `<li class="wrap" style="align-items:flex-start"><span class="lvl" title="Puntos">${a.st.eligible ? '+' + (r?.points || 0) : a.base}</span><div class="g"><h3>${h(a.name)}</h3><small>${h(p.name)}, ${a.date ? fullDate(a.date) : 'fecha por completar'}<br>${DISC[a.c.discipline][0]}: ${a.c.modality}. ${Catalog.LEVELS[a.base][1]} ${Catalog.LEVELS[a.base][0]}, vale ${a.base} puntos${a.org ? '. Organiza ' + h(a.org) : ''}${a.detail ? '<br>' + h(a.detail) : ''}${a.reportedBy ? `<br>Reportada por ${h(person(a.reportedBy)?.name)}` : ''}</small>
    ${res ? `<p class="s">${res}${a.st.eligible ? `. ${r.base} por participar${r.bonus ? `, +${r.bonus} por el puesto` : ''}${r.repeated ? ' (ya la había hecho dos veces)' : ''}` : ''}</p>` : ''}
    <div class="row" style="margin:8px 0">${st([a.st.label, a.st.cls, a.st.cls === 'ok' ? 'check' : a.st.cls === 'warn' ? 'clock' : 'x'])}<span class="vote">${ROSTER.map((q, i) => av(person(q.id), `title="${h(q.name)}: ${a.st.votes[i] ? a.st.votes[i].yes ? 'aprobó' : 'rechazó' : 'sin votar'}"`).replace('class="av"', `class="av ${a.st.votes[i]?.yes ? '' : 'no'}"`)).join('')}</span>${linkOf(a.link, 'Convocatoria')}${linkOf(R?.link, 'Evidencia')}${R?.file && Store.fileUrl(R.file) ? `<a class="link" href="${h(Store.fileUrl(R.file))}" target="_blank" rel="noopener">Archivo</a>` : ''}</div><div class="row">${b.join('')}</div></div></li>`;
}
const srcLine = (ms, k) => { const l = [...new Set(ms.filter(m => m[k] != null).map(m => srcOf(m, k)))]; return l.length ? `<p class="s" style="margin-top:10px">Fuente: ${l.map(h).join(' · ')}.${l.length > 1 ? ' Son equipos distintos: el cambio puede venir del equipo.' : ''}${k === 'weight' ? ' El peso es referencial, no puntúa.' : ''}</p>` : ''; };
const linkOf = (u, t) => /^https:\/\//.test(u || '') ? `<a class="link" href="${h(u)}" target="_blank" rel="noopener">${t}</a>` : '';

/* ---------- simulador (privado, solo este dispositivo) ---------- */
let sim = null;
function simLoad() {
  if (sim?.me === S.me) return; try { sim = JSON.parse(mem.get('sim:' + S.me)); } catch { sim = null; }
  if (sim) return; const b = bodyOf(S.me).base || {}; sim = { me: S.me, a: {}, b: {}, ev: [], };
  ['bf', 'ffm', 'waist', 'fold'].forEach(k => { sim.a[k] = b[k] ?? null; sim.b[k] = b[k] ?? null; });
}
const SR = { bf: [5, 40, .1], ffm: [40, 90, .1], waist: [60, 120, .1], fold: [3, 50, .5] };
const SIMR = { directo: [['', 'Participo y termino', 'Llego a la meta o completo la prueba'], ['1', 'Quedo en primer lugar', 'Suma 3 puntos extra'], ['2', 'Quedo segundo o tercero', 'Suma 1 punto extra'], ['x', 'No la termino', 'No da puntos']], torneo: [['', 'Juego tres partidos o combates, o más', 'Da el puntaje completo'], ['p1', 'Pierdo en el primero', 'Da 2 puntos'], ['p2', 'Pierdo en el segundo', 'Da hasta 3 puntos'], ['1', 'Quedo en primer lugar', 'Suma 3 puntos extra'], ['2', 'Quedo segundo o tercero', 'Suma 1 punto extra']], expedicion: [['', 'La completo', 'Llego al objetivo aprobado'], ['r', 'Regreso por seguridad', 'La salida empezó, pero no se pudo seguir']] };
const simRes = r => ({ planned: 3, played: r === 'p1' ? 1 : r === 'p2' ? 2 : 3, outcome: r === 'x' ? 'dnf' : r === 'r' ? 'abandoned' : 'completed', place: +r || null, field: 10 });
const simCode = e => e.r ?? (e.place ? String(Math.min(e.place, 2)) : '');
/* Parte de tus retos reales que todavía pueden puntuar y les suma los simulados */
function simSport() {
  const real = tally(S.me).list.filter(a => a.stage !== 'no').map(a => ({ ...a, eligible: true, result: a.result || DONE }));
  const ev = sim.ev.map((e, i) => ({ ...Catalog.byKey(e.key), id: 's' + i, date: '9999', seq: i, eligible: true, result: simRes(simCode(e)) }));
  return { real, ev, s: Rules.sport([...real, ...ev], params()) };
}
const step = (n, t, x = '') => `<div class="head"><small>Paso ${n} de 3</small>${n > 1 ? '<button class="link" data-act="wzBack">Atrás</button>' : ''}</div><div class="steps3" aria-hidden="true">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div><h2 style="margin:16px 0 4px">${t}</h2><p class="s" style="margin-bottom:16px">${x}</p>`;
function verdict(c, r, code) {
  if (code === 'x') return ['No sumarías puntos', 'Si no terminas la competencia, no da puntos.'];
  const twice = r.repeated ? 'Sería al menos la tercera vez que haces esta actividad, y participar ya no suma.' : '';
  if (!r.points) return ['No sumarías puntos', twice + (c.type === 'competicion' ? ' Solo sumarías si quedas entre los tres primeros.' : '')];
  if (code === 'r') return [`Sumarías ${pts(r.points)}`, 'Es lo que vale empezar la salida y regresar por seguridad.'];
  return [`Sumarías ${pts(r.points)}`, `${r.base ? `${r.base} por participar${r.bonus ? ` y ${r.bonus} por quedar entre los tres primeros` : ''}` : `${twice} Solo cuenta ${r.bonus} por quedar entre los tres primeros`}.${r.ordinal === 2 ? ' Es la segunda vez que haces esta actividad: la próxima ya no te dará puntos por participar.' : r.ordinal === 1 ? ' Podrías hacerla una vez más y volver a sumar por participar.' : ''}`.replace('..', '.')];
}
function wizard() {
  const w = S.wz || {}, used = tally(S.me).used;
  if (w.done && sim.ev.length) {
    const { ev, s } = simSport(), c = ev[ev.length - 1], code = simCode(sim.ev[sim.ev.length - 1]), v = verdict(c, s.rows.find(x => x.id === c.id), code), P = plain(c);
    return `<div class="res">${art(s.rows.find(x => x.id === c.id).points ? 'medal' : 'target')}<div><small>${DISC[c.discipline][0]}: ${P.t}. ${SIMR[c.type === 'expedicion' ? 'expedicion' : c.format].find(x => x[0] === code)?.[1] || ''}</small><h2>${v[0]}</h2><p>${v[1]}</p></div></div><div class="row" style="margin-top:20px">${btn('Probar otra actividad', 'wzNew')}${btn('Proponerla al grupo', 'propose:' + c.key, 'line')}</div>`;
  }
  if (w.key) { const c = Catalog.byKey(w.key); return step(3, '¿Cómo crees que te iría?', `${DISC[c.discipline][0]}: ${plain(c).t}.`) + `<div class="opts">${SIMR[c.type === 'expedicion' ? 'expedicion' : c.format].map(([v, t, d]) => `<button data-act="wzR:${v}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>`; }
  if (w.d) return step(2, '¿Cuál de estas harías?', 'Mientras más exigente, más puntos.') + `<div class="opts">${Catalog.items.filter(i => i.discipline === w.d).map(i => `<button data-act="wzK:${i.key}"><b>${plain(i).t}</b><small>${plain(i).d ? plain(i).d + '. ' : ''}${used[i.key] ? used[i.key] > 1 ? 'Ya la hiciste dos veces.' : 'Ya la hiciste una vez.' : ''}</small><em>${i.base} puntos</em></button>`).join('')}</div>`;
  return step(1, '¿Qué actividad te gustaría hacer?', 'Elige una y te decimos cuántos puntos te daría.') + `<div class="disc">${Catalog.disciplines.map((d, i) => `<button data-act="wzD:${i}">${ic(DISC[d.name][1])}<b>${DISC[d.name][0]}</b></button>`).join('')}</div>`;
}
function simDraw() {
  simLoad();
  $('#simIn').innerHTML = S.simTab === 'deporte' ? wizard() : `<div class="head"><h2>¿Cuántos puntos ganaría si cambian mis medidas?</h2><button class="link" data-act="simReset">Empezar de nuevo</button></div><p class="s">Mueve cada barra hasta la medida que quieras probar. Los puntos cambian al instante.</p>
    ${Object.keys(SR).map(k => { const [lo, hi, s] = SR[k]; return `<div class="sim"><label for="s-b-${k}">${METRICS[k].name}, ${METRICS[k].unit}</label>${sim.a[k] == null ? `<small>Todavía no te han tomado esta medida. Escribe un valor para probar.</small><input type="number" id="s-a-${k}" data-sa="${k}" step="${s}" min="0" inputmode="decimal" aria-label="Medida de hoy de ${METRICS[k].name}">` : `<input type="range" id="s-b-${k}" data-sb="${k}" min="${lo}" max="${hi}" step="${s}" value="${sim.b[k]}"><input type="number" id="s-n-${k}" data-sb="${k}" step="${s}" value="${sim.b[k]}" inputmode="decimal" aria-label="Medida a probar de ${METRICS[k].name}"><small>Hoy: <button class="link" style="min-height:24px;padding:0" data-act="simClear:${k}">${fmt(sim.a[k], 2)} ${METRICS[k].unit}, cambiar</button></small>`}</div>`; }).join('')}`;
  simOut();
}
function simOut() {
  mem.set('sim:' + S.me, JSON.stringify(sim));
  const b = Rules.body(sim.a, sim.b, params()), { real, ev, s } = simSport(), now = Rules.sport(real, params()), row = id => s.rows.find(x => x.id === id);
  if (S.simTab === 'deporte') {
    $('#simOut').innerHTML = `<h2>Tus puntos por deportes</h2><p class="total num" style="margin:10px 0 14px"><b>${s.points}</b> de 25 puntos</p><div class="bar two"><i style="width:${now.points * 4}%"></i><i class="w" style="width:${(s.points - now.points) * 4}%"></i></div>
      <h3 style="margin:22px 0 4px">Lo que ya hiciste: ${pts(now.points)}</h3>${real.length ? `<ul class="list plan">${real.map(a => `<li><span class="g">${h(a.name)}<br><small>${{ ok: 'Confirmado', wait: 'Por confirmar', plan: 'Aún no ocurre' }[a.stage]}</small></span><b>+${row(a.id).points}</b></li>`).join('')}</ul>` : '<p class="s">Todavía nada.</p>'}
      <h3 style="margin:22px 0 4px">Lo que estás probando: ${pts(s.points - now.points)}</h3>${ev.length ? `<ul class="list plan">${ev.map((c, i) => `<li><span class="g">${plain(c).t}<br><small>${DISC[c.discipline][0]}</small></span><b>+${row(c.id).points}</b><button class="x" data-act="simDel:${i}" aria-label="Quitar ${plain(c).t}">${ic('x')}</button></li>`).join('')}</ul>` : '<p class="s">Sigue los pasos para agregar una actividad.</p>'}
      ${s.excess ? `<p class="note" style="margin-top:14px">Pasas el máximo por ${s.excess}. Esos puntos no suman, pero sirven para desempatar.</p>` : ''}<p class="s" style="margin-top:16px">Ningún punto vale un riesgo: elige según tu preparación.</p>`;
  } else { const g = GAIN(params()), total = Rules.r2(Object.keys(g).reduce((a, k) => a + (b[k] || 0), 0)); $('#simOut').innerHTML = `<h2>Tu puntaje del reto</h2><p class="total num" style="margin:10px 0 14px"><b>${fmt(Rules.r2(total + s.points), 2)}</b> de 100 puntos</p>${scoreBar(total, s.points)}<div style="margin-top:18px">${Object.keys(g).map(k => `<div class="head" style="margin:0;padding:8px 0"><span>${g[k][0]}</span><b>${b[k] == null ? '<small>Falta la medida</small>' : '+' + fmt(b[k], 2)}</b></div>`).join('')}<div class="head" style="margin:0;padding:8px 0"><span>Deportes, contando lo que probaste</span><b>+${s.points}</b></div></div><p class="s" style="margin-top:10px">No es una meta ni una recomendación. Cualquier cambio corporal conviene verlo con tu nutricionista.</p>`; }
}

/* ---------- diálogos ---------- */
const field = (id, label, v, o = {}) => `<label class="f ${o.w ? 'w' : ''}"><span>${label}</span><input id="${id}" name="${id}" type="${o.type || 'text'}" value="${h(v)}" ${o.type === 'number' ? 'inputmode="decimal" step="any" min="0"' : ''} ${o.req ? 'required' : ''} ${o.x || ''}>${o.hint ? `<small>${o.hint}</small>` : ''}</label>`;
const lastSrc = q => measures(S.me).reduce((v, m) => m.src?.[q] || v, '');
const srcField = (q, m) => field('m-src-' + q, 'Fuente: equipo usado', m.src?.[q] || lastSrc(q) || (q === 'bia' ? 'RENPHO' : TOOL[q]), { x: 'maxlength="60"' });
const DLG = {
  who: () => ({ t: '¿Quién eres?', b: `<div class="people">${people().map(p => `<button data-act="me:${p.id}">${av(p)}${h(p.name)}</button>`).join('')}</div><p class="s">Este dispositivo recordará tu elección. Puedes cambiarla en Reglas y ajustes.</p>` }),
  how: () => ({ t: 'Cómo funciona el reto', b: `<p>Somos cuatro y gana quien sume más puntos, de 100 posibles, hasta el ${fullDate(cfg().finalDate)}.</p>
    ${[['tape', 'Medidas: hasta 75 puntos', 'Te miden al inicio y al final. Sumas si bajas grasa, cintura y pliegue abdominal, y si conservas tu músculo.'], ['medal', 'Deportes: hasta 25 puntos', 'Sumas por participar en carreras, torneos, montaña o apnea. Una carrera de 5K vale 2 puntos y una media maratón vale 5.'], ['podium', 'Entre todos se confirma', 'Propones un reto, los cuatro lo aprueban, subes la foto y otra persona la revisa. Hasta entonces tus puntos dicen “por confirmar”.'], ['ticket', 'El premio', 'Quien gana no paga su vuelo a Río. Lo pagan los otros tres.']].map(x => `<div class="howto">${art(x[0])}<div><h3>${x[1]}</h3><p class="s">${x[2]}</p></div></div>`).join('')}<div class="row">${btn('Entendido', 'close')}<button class="link" data-act="go:reglas">Ver todas las reglas</button></div>` }),
  guide: () => ({ t: 'Cómo medir', b: `<p>La inicial y la final llevan tres lecturas de cada prueba. La cintura y el pliegue los toma alguien con formación ISAK. Confirma con esa persona los detalles de esta guía.</p><section class="note"><h3>Antes de medirte</h3><ul class="steps" style="margin-top:8px"><li>En la mañana, en ayunas, después de ir al baño y con ropa ligera.</li><li>Sin entrenamiento intenso, alcohol ni sauna el día anterior, y con hidratación normal.</li><li>Mismo evaluador, mismos equipos y hora parecida en la inicial y en la final.</li></ul></section>
    ${[['1. Bioimpedancia multifrecuencia', 'Fuente: máquina RENPHO. Da el % de grasa y la masa libre de grasa, que puntúan.', ['Descalzo, sin objetos metálicos y con la misma postura.', 'Tres lecturas seguidas.', 'Vale el informe con el % de grasa del medio. De ese mismo informe sale la masa libre de grasa.', 'Peso, músculo por zona, grasa visceral y lo demás del informe quedan como referencia.']], ['2. Perímetro de cintura', 'Fuente: cinta métrica, técnica ISAK, en cm. No se toma del informe de la máquina.', ['De pie, relajado y con los brazos cruzados sobre el pecho.', 'En la parte más estrecha entre la última costilla y la cresta ilíaca. Si no se distingue, en el punto medio.', 'Cinta horizontal, sin apretar, al final de una exhalación normal.', 'Tres medidas. Vale la mediana.']], ['3. Pliegue abdominal', 'Fuente: plicómetro, técnica ISAK, en mm. No se toma del informe de la máquina.', ['Pliegue vertical, 5 cm a la derecha del centro del ombligo, con el punto marcado.', 'Se lee dos segundos después de aplicar el plicómetro.', 'El mismo plicómetro en la inicial y en la final. Suelta el pliegue entre una medida y otra.', 'Tres medidas. Vale la mediana.']]].map(g => `<section class="note"><h3>${g[0]}</h3><p class="s" style="margin-bottom:8px">${g[1]}</p><ul class="steps">${g[2].map(x => `<li>${x}</li>`).join('')}</ul></section>`).join('')}
    <section class="note"><h3>Ejemplo de mediana</h3><p>Tres informes marcan 19,7 %, 20,6 % y 19,9 % de grasa. El del medio es 19,9 %, y de ese informe salen también el peso y la masa libre de grasa. La lectura rara de 20,6 % ya no decide.</p></section>
    <p class="s">Si una lectura sale muy distinta, se repite la prueba. No se elige la más favorable. No restrinjas agua ni comida para cambiar el resultado.</p>` }),
  measure(id) {
    const m = raw.measurements.find(x => x.id === id && x.pid === S.me) || {}, c = cfg(), T = today(), ph = m.phase || (T >= c.finalFrom ? 'final' : bodyOf(S.me).ini ? 'control' : T >= c.initFrom ? 'inicial' : 'preliminar');
    const bia = m.readings?.bia?.length ? m.readings.bia : [m], g = (k, i) => m.readings?.[k]?.length ? m.readings[k][i] : i ? null : m[k];
    return { t: id ? 'Editar medición' : 'Agregar medición', b: `<form id="fm" class="form">
      <div class="drop w"><input type="file" id="m-file" accept="application/pdf,image/*" aria-label="Cargar informe">${ic('file')}<b style="font-weight:600">Carga el PDF o la captura</b><small>Se llena la siguiente lectura libre y revisas antes de guardar.</small></div><div class="w" id="m-msg" hidden></div>
      <label class="f"><span>Tipo</span><select id="m-phase">${Object.entries(PHASE).map(([k, v]) => `<option value="${k}" ${k === ph ? 'selected' : ''}>${v}</option>`).join('')}</select></label>${field('m-date', 'Fecha', m.date || T, { type: 'date', req: 1, x: `max="${T}"` })}
      <fieldset class="w"><legend>Bioimpedancia</legend>${srcField('bia', m)}<div class="rd"><span></span><span>Peso, kg</span><span>Grasa, %</span><span>Masa sin grasa, kg</span></div>${[0, 1, 2].map(i => `<div class="rd"><span id="m-u${i}">${i + 1}</span>${['weight', 'bf', 'ffm'].map(k => `<input type="number" step="any" min="0" inputmode="decimal" id="m-${k}${i}" value="${h(bia[i]?.[k])}" aria-label="${METRICS[k].name}, lectura ${i + 1}">`).join('')}</div>`).join('')}</fieldset>
      ${['waist', 'fold'].map(k => `<fieldset class="w"><legend>${k === 'waist' ? 'Perímetro de cintura, cm' : 'Pliegue abdominal, mm'}</legend><p class="s">Antropometría con técnica ISAK. No lo copies del informe de la máquina.</p>${srcField(k, m)}<div class="rd"><span></span>${[0, 1, 2].map(i => `<input type="number" step="any" min="0" inputmode="decimal" id="m-${k}${i}" value="${h(g(k, i))}" aria-label="${METRICS[k].name}, lectura ${i + 1}">`).join('')}</div></fieldset>`).join('')}
      <p class="note w" id="m-off"></p>
      <details class="w"><summary>Datos referenciales del informe (opcional, no puntúan)</summary><div class="form">${field('m-smm', 'Músculo esquelético, kg', m.smm, { type: 'number' })}${field('m-visceral', 'Grasa visceral', m.visceral, { type: 'number' })}</div>
        ${[['muscle', 'Músculo por zona'], ['fat', 'Grasa por zona']].map(([z, t]) => `<p style="margin:14px 0 8px;font-weight:500">${t}</p>${SEG.map(([s, n]) => `<div class="rd" style="grid-template-columns:minmax(0,1fr) repeat(2,minmax(0,1fr));margin-bottom:8px"><span>${n}</span><input type="number" step="any" min="0" id="m-${z}-kg-${s}" value="${h(m.seg?.[z]?.kg?.[s])}" placeholder="kg" aria-label="${t}, ${n}, kg"><input type="number" step="any" min="0" id="m-${z}-pct-${s}" value="${h(m.seg?.[z]?.pct?.[s])}" placeholder="%" aria-label="${t}, ${n}, % del estándar"></div>`).join('')}`).join('')}</details>
      <p class="err w" id="ferr" role="alert"></p><div class="row w"><button class="btn" type="submit">Guardar medición</button>${id ? btn('Eliminar', 'delM:' + id, 'bad') : ''}<button type="button" class="link" data-act="dlg:guide">Cómo medir</button></div></form>`, after: official };
  },
  verifyM(id) { const m = raw.measurements.find(x => x.id === id); if (!m) return null; return { t: 'Verificar medición', b: `<p>${h(person(m.pid).name)}, ${fullDate(m.date)}. ${Object.keys(METRICS).filter(k => m[k] != null).map(k => `${METRICS[k].short} ${fmt(m[k], 2)} ${METRICS[k].unit}`).join(', ')}.</p>${Rules.isComplete(m) ? '' : '<p class="note">Está incompleta: faltan medidas para puntuar.</p>'}<form id="fv" class="form" data-id="${h(id)}">${field('v-ev', 'Evaluador que tomó la medición', m.evaluator, { w: 1, req: 1 })}<label class="chk w"><input type="checkbox" id="v-ok" required><span>Revisé la evidencia. Los valores coinciden y el evaluador no reportó ningún problema de salud.</span></label><p class="err w" id="ferr" role="alert"></p><div class="w"><button class="btn">Marcar como verificada</button></div></form>` }; },
  goals() {
    const p = person(S.me), b = bodyOf(S.me).latest;
    return { t: 'Tu perfil', b: `<div class="row" style="gap:18px">${av(p).replace('class="av" style="', 'class="av" style="--s:84px;')}<label class="btn line sm" style="position:relative;cursor:pointer">Cambiar foto<input type="file" accept="image/*" id="g-photo" style="position:absolute;inset:0;opacity:0;width:100%;cursor:pointer"></label></div>
    <form id="fg" class="form"><p class="w s">Tus objetivos los decides tú, mejor junto a tu nutricionista. La app solo compara tu avance con ellos. Puedes dejar vacíos los que quieras.</p>${Object.entries(METRICS).map(([k, M]) => field('g-' + k, `${M.name}, ${M.unit}`, p.goals?.[k], { type: 'number', hint: b?.[k] == null ? 'Sin medir' : `Hoy: ${fmt(b[k], 2)}` })).join('')}<p class="err w" id="ferr" role="alert"></p><div class="row w"><button class="btn">Guardar objetivos</button></div></form>
    <details><summary>Retirarme del reto</summary><p class="s" style="margin-bottom:10px">Según lo acordado, quien se retira pierde y paga su parte del premio.</p>${btn(p.withdrawn ? 'Volver al reto' : 'Retirarme', 'withdraw', 'bad sm')}</details>` };
  },
  activity(id) {
    const a = raw.activities.find(x => x.id === id) || {}, c = Catalog.byKey(a.key), d = c?.discipline || Catalog.disciplines[0].name;
    return { t: id ? 'Editar reto' : 'Proponer un reto', b: `<form id="fa" class="form" data-id="${h(id || '')}">${field('a-name', 'Nombre del evento o salida', a.name, { w: 1, req: 1, x: 'maxlength="90"' })}<label class="f"><span>Disciplina</span><select id="a-disc">${Catalog.disciplines.map(x => `<option ${x.name === d ? 'selected' : ''}>${x.name}</option>`).join('')}</select></label><label class="f"><span>Modalidad</span><select id="a-key" data-v="${h(a.key || '')}"></select></label>
      <p class="note w" id="a-info"></p>${field('a-date', 'Fecha', a.date || '', { type: 'date', req: 1, x: `min="${cfg().sportStart}" max="${cfg().finalDate}"` })}${field('a-org', 'Organizador u operador', a.org, { req: 1, x: 'maxlength="90"' })}${field('a-detail', 'Formato, distancias o ruta', a.detail, { w: 1, x: 'maxlength="160"', hint: 'Ayuda al grupo a decidir el nivel' })}${field('a-link', 'Enlace de la convocatoria (opcional)', a.link, { w: 1, type: 'url', x: 'placeholder="https://"' })}
      <p class="s w">${id ? 'Si cambias algo, los cuatro vuelven a votar.' : 'Los cuatro deben aprobarlo antes de la fecha del evento. Tu voto se registra al proponerlo.'}${a.reported ? ' Como ya pasó, también hace falta que los cuatro acepten la regla de eventos ya realizados. Después sube la evidencia.' : ''}</p><p class="err w" id="ferr" role="alert"></p><div class="row w"><button class="btn">${id ? 'Guardar cambios' : 'Proponer'}</button>${id ? btn('Cancelar reto', 'cancelA:' + id, 'bad') : ''}</div></form>`, after: actInfo };
  },
  result(id) {
    const a = acts(S.me).find(x => x.id === id); if (!a) return null; const r = a.result || {}, t = a.format === 'torneo';
    return { t: 'Registrar resultado', b: `<p>${h(a.name)}, ${fullDate(a.date)}</p><form id="fr" class="form" data-id="${h(id)}">${t ? field('r-planned', 'Encuentros que prevé el formato', r.planned, { type: 'number', req: 1 }) + field('r-played', 'Encuentros que disputaste', r.played, { type: 'number', req: 1, hint: 'Sin contar pases directos' }) : `<label class="f w"><span>¿Cómo terminó?</span><select id="r-out"><option value="completed">Lo completé</option><option value="abandoned" ${r.outcome === 'abandoned' ? 'selected' : ''}>${a.type === 'expedicion' ? 'Empezó, pero regresamos por seguridad' : 'No lo terminé'}</option>${a.type === 'expedicion' ? `<option value="dnf" ${r.outcome === 'dnf' ? 'selected' : ''}>No empezó, o no se completó por otro motivo</option>` : ''}</select></label>`}
      ${a.type === 'competicion' ? field('r-place', 'Puesto oficial (opcional)', r.place, { type: 'number' }) + field('r-field', 'Competidores en tu categoría', r.field, { type: 'number', hint: 'El podio cuenta desde cinco' }) : ''}
      ${field('r-link', 'Enlace de evidencia', r.link, { w: 1, type: 'url', x: 'placeholder="https://"', hint: 'Resultados oficiales, Strava o registro GPS' })}<label class="f w"><span>O sube una foto o PDF</span><input type="file" id="r-file" accept="image/*,application/pdf"><small>${r.file ? 'Ya hay un archivo. Si subes otro, lo reemplaza.' : ''}</small></label><p class="err w" id="ferr" role="alert"></p><div class="w"><button class="btn">Enviar a verificación</button></div></form>` };
  },
};
function openDlg(name, arg, vals) {
  const d = DLG[name](arg); if (!d) return; S.dlg = { name, arg };
  dlg.innerHTML = `<div class="dh"><h2 id="dt">${d.t}</h2>${name === 'who' && !S.me ? '' : `<button class="x" data-act="close" aria-label="Cerrar">${ic('x')}</button>`}</div><div class="db">${d.b}</div>`;
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; files = [];
  if (vals) for (const [k, v] of vals) { const e = document.getElementById(k); if (e && e.type !== 'file') { if (e.type === 'checkbox') e.checked = v; else e.value = v; if (k === 'a-disc') actInfo(); } }
  d.after?.();
}
const closeDlg = () => { S.dlg = null; if (dlg.open) dlg.close(); };
dlg.addEventListener('cancel', e => { if (!S.me) e.preventDefault(); }); dlg.addEventListener('close', () => { S.dlg = null; if (!S.me) openDlg('who'); });
let files = [];
const nv = id => { const e = document.getElementById(id), v = e?.value.trim(); return v ? parseFloat(v.replace(',', '.')) : null; };
/* Lectura oficial: informe con la grasa del medio; mediana en cintura y pliegue */
function readForm() {
  const bia = [0, 1, 2].map(i => ({ i, weight: nv('m-weight' + i), bf: nv('m-bf' + i), ffm: nv('m-ffm' + i) })).filter(r => r.weight != null || r.bf != null || r.ffm != null);
  const s = bia.filter(r => r.bf != null), use = Rules.officialBia(bia) || {}, l = k => [0, 1, 2].map(i => nv('m-' + k + i)).filter(v => v != null), w = l('waist'), f = l('fold');
  let ffm = use.ffm ?? null, derived = false; if (ffm == null && use.weight && use.bf) { ffm = Rules.r2(use.weight * (1 - use.bf / 100)); derived = true; }
  return { weight: use.weight ?? null, bf: use.bf ?? null, ffm, ffmDerived: derived, waist: Rules.median(w), fold: Rules.median(f), used: use.i, n: s.length, readings: { bia: bia.map(({ i, ...r }) => r), waist: w, fold: f } };
}
function official() {
  const r = readForm(), ph = $('#m-phase').value, need = (ph === 'inicial' || ph === 'final') && [r.n, r.readings.waist.length, r.readings.fold.length].some(n => n < 3);
  [0, 1, 2].forEach(i => $('#m-u' + i).className = i === r.used && r.n > 1 ? 'used' : '');
  $('#m-off').innerHTML = `<b>Valor que se guarda</b><br>${['bf', 'ffm', 'waist', 'fold', 'weight'].map(k => `${METRICS[k].short}${k === 'weight' ? ' (referencial)' : ''}: ${r[k] == null ? 'falta' : fmt(r[k], 2) + ' ' + METRICS[k].unit}`).join(' · ')}${r.ffmDerived ? '<br>Masa sin grasa calculada con peso y % de grasa. Si el informe la trae, escríbela.' : ''}${r.n === 2 ? '<br>Con dos lecturas se toma la de menor grasa. Agrega la tercera.' : ''}${need ? '<br>Para puntuar, la inicial y la final llevan tres lecturas de cada prueba.' : ''}`;
}
function actInfo() {
  const d = $('#a-disc').value, s = $('#a-key'), cur = s.value || s.dataset.v, it = Catalog.items.filter(i => i.discipline === d);
  s.innerHTML = it.map(i => `<option value="${i.key}" ${i.key === cur ? 'selected' : ''}>${i.modality}</option>`).join(''); const i = Catalog.byKey(s.value), n = acts(S.me).filter(a => a.key === i.key && !['cancelada', 'rechazada'].includes(a.st.k) && a.id !== $('#fa').dataset.id).length;
  $('#a-info').textContent = `${Catalog.LEVELS[i.base][1]} ${Catalog.LEVELS[i.base][0]}: vale ${i.base} puntos. ${n >= 2 ? `Ya tienes ${n} de este tipo: ${i.type === 'competicion' ? 'esta solo sumaría si quedas entre los tres primeros.' : 'esta no sumaría.'}` : n ? 'Sería la segunda y última vez que te da puntos por participar.' : ''} ${i.note}`;
}

/* ---------- guardar ---------- */
const toast = t => { const e = $('#toast'); e.textContent = t; clearTimeout(toast.t); toast.t = setTimeout(() => e.textContent = '', 3800); };
const put = (c, id, v) => { const { id: _, ...o } = v; return store.set(c, id, JSON.parse(JSON.stringify(o))); };
const log = text => put('log', Store.uid(), { at: Date.now(), by: S.me, text: `${person(S.me).name} ${text}` }).catch(() => { });
async function busy(el, fn) { if (!store) return toast('Los datos aún se están abriendo.'); if (S.status !== 'ready') return toast('Espera a que carguen los datos para guardar.'); if (el) el.disabled = true; try { await fn(); } catch (e) { const f = dlg.open && $('#ferr'); if (f) f.textContent = e.message; else toast(e.message); } finally { if (el) el.disabled = false; } }
async function shrink(file, max, square) {
  const img = await createImageBitmap(file).catch(() => { throw new Error('No se pudo abrir esa imagen. Prueba con JPG o PNG.'); }), c = document.createElement('canvas');
  if (square) { const s = Math.min(img.width, img.height); c.width = c.height = Math.min(max, s); c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, c.width, c.height); }
  else { const k = Math.min(1, max / Math.max(img.width, img.height)); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); }
  return new Promise(r => c.toBlob(r, 'image/jpeg', .85));
}
const upload = async f => { const b = f.type.startsWith('image/') ? await shrink(f, 1600) : f, id = await store.upload(b); if (!id) toast('El archivo no se pudo guardar aquí. Los datos sí.'); return id; };
const fill = (i, d) => { const s = (id, v) => { if (v != null) document.getElementById(id).value = v; };['weight', 'bf', 'ffm'].forEach(k => s('m-' + k + i, d[k])); if (d.waist != null && nv('m-waist0') == null) s('m-waist0', d.waist); if (d.fold != null && nv('m-fold0') == null) s('m-fold0', d.fold); s('m-smm', d.smm); s('m-visceral', d.visceral); s('m-date', d.date); if (d.src) s('m-src-bia', d.src); official(); };
async function importFile(file) {
  const msg = $('#m-msg'), say = t => { msg.hidden = false; msg.innerHTML = t; }; say('<p class="s">Leyendo el informe…</p>'); files.push(file);
  const slot = [0, 1, 2].find(i => ['weight', 'bf', 'ffm'].every(k => nv('m-' + k + i) == null)) ?? 2;
  try {
    const r = await Importer.read(file); if (!dlg.open || !$('#m-msg')) return; fill(slot, r.data);
    const got = Object.keys(r.data).filter(k => k !== 'date' && k !== 'src').length, u = r.image && URL.createObjectURL(r.image);
    say(`<p>${got >= 3 ? `Se llenó la lectura ${slot + 1}. Compara con el informe antes de guardar.` : 'No se pudieron leer los datos del archivo. Míralo aquí y cópialos.'}</p>${reader && r.image && got < 3 ? `<div class="row" style="margin:10px 0">${btn('Leer con Claude', 'claude', 'sm line')}<small>Envía esta imagen a Claude con tu cuenta.</small></div>` : ''}${u ? `<details ${got < 3 ? 'open' : ''}><summary>Ver el informe</summary><img src="${u}" alt="Informe cargado" style="width:100%;border-radius:14px"></details>` : ''}`);
    importFile.img = r.image; importFile.slot = slot;
  } catch (e) { say(`<p class="err">${h(e.message || 'No se pudo leer el archivo.')} Puedes escribir los datos a mano.</p>`); }
}
const SUBMIT = {
  async fm() {
    const id = S.dlg.arg, old = raw.measurements.find(x => x.id === id) || {}, r = readForm(), seg = {};
    for (const z of ['muscle', 'fat']) for (const u of ['kg', 'pct']) for (const [s] of SEG) { const v = nv(`m-${z}-${u}-${s}`); if (v != null) ((seg[z] ||= {})[u] ||= {})[s] = v; }
    const { used, n, ...v } = r, src = {}; for (const q of ['bia', 'waist', 'fold']) if (r.readings[q].length) src[q] = $('#m-src-' + q).value.trim(); const m = { ...v, src, pid: S.me, date: $('#m-date').value, phase: $('#m-phase').value, smm: nv('m-smm'), visceral: nv('m-visceral'), seg, seq: old.seq || Date.now(), files: old.files || [], verified: false, evaluator: old.evaluator || '' };
    const e = Object.values(Rules.validateMeasure(m)); if (m.date > today()) e.push('La fecha no puede ser futura.'); if (m.weight == null && m.bf == null && m.waist == null && m.fold == null) e.push('Escribe al menos una medida.');
    for (const b of m.readings.bia) Object.values(Rules.validateMeasure({ ...b, date: 'x' })).forEach(t => e.includes(t) || e.push(t));
    if (m.phase === 'inicial' && raw.measurements.some(x => x.pid === S.me && x.phase === 'inicial' && x.id !== id)) e.push('Ya tienes una inicial oficial. Edítala en el historial.');
    if (e.length) throw new Error(e.join(' '));
    for (const f of files) { const i = await upload(f); if (i) m.files = [...m.files, i]; } files = [];
    await put('measurements', id || Store.uid(), m); log(`${id ? 'editó' : 'registró'} una medición ${PHASE[m.phase].toLowerCase()} del ${day(m.date)}`); closeDlg(); toast('Medición guardada');
  },
  async fv(f) { const m = raw.measurements.find(x => x.id === f.dataset.id); await put('measurements', m.id, { ...m, evaluator: $('#v-ev').value.trim(), verified: true, verifiedBy: S.me, verifiedAt: Date.now() }); log(`verificó la medición de ${person(m.pid).name} del ${day(m.date)}`); closeDlg(); toast('Medición verificada'); },
  async fg() { const goals = {}; for (const k in METRICS) goals[k] = nv('g-' + k); const e = Object.values(Rules.validateMeasure({ ...goals, date: 'x' })); if (e.length) throw new Error(e.join(' ')); await put('participants', S.me, { ...doc(S.me), goals }); log('actualizó sus objetivos'); closeDlg(); toast('Objetivos guardados'); },
  async fa(f) {
    const id = f.dataset.id || Store.uid(), old = raw.activities.find(x => x.id === id), a = { pid: S.me, name: $('#a-name').value.trim(), key: $('#a-key').value, date: $('#a-date').value, org: $('#a-org').value.trim(), detail: $('#a-detail').value.trim(), link: $('#a-link').value.trim(), rev: (old?.rev || 0) + 1, seq: old?.seq || Date.now(), ...(old?.reportedBy ? { reportedBy: old.reportedBy } : {}) };
    if (a.link && !/^https:\/\//.test(a.link)) throw new Error('El enlace debe empezar con https://');
    if (/^(DUA|ACUA)_/.test(a.key) && !a.detail) throw new Error('Duatlón y acuatlón no tienen distancias definidas. Escríbelas para que los cuatro aprueben el nivel.');
    await put('activities', id, a); await put('approvals', `${id}_${S.me}`, { aid: id, pid: S.me, rev: a.rev, yes: true, date: today(), at: Date.now() }); log(`${old ? 'editó' : 'propuso'} ${a.name}`); closeDlg(); S.view = 'retos'; S.tab = 'registro'; S.filter = 'todos'; render(); toast('Reto enviado al grupo para aprobación');
  },
  async fr(f) {
    const a = raw.activities.find(x => x.id === f.dataset.id), c = Catalog.byKey(a.key), t = c.format === 'torneo', r = { outcome: t ? 'completed' : $('#r-out').value, link: $('#r-link').value.trim(), file: a.result?.file || null };
    if (t) { r.planned = nv('r-planned'); r.played = nv('r-played'); if (![r.planned, r.played].every(Number.isInteger) || r.planned < 1 || r.played > r.planned) throw new Error('Los encuentros disputados no pueden superar los previstos.'); }
    if (c.type === 'competicion') { r.place = nv('r-place'); r.field = nv('r-field'); if (r.place != null && (!Number.isInteger(r.place) || r.place < 1 || !(r.field >= r.place))) throw new Error('Revisa el puesto y el número de competidores.'); }
    if (r.link && !/^https:\/\//.test(r.link)) throw new Error('El enlace debe empezar con https://');
    const file = $('#r-file').files[0]; if (file) r.file = await upload(file) || r.file; if (!r.link && !r.file) throw new Error('Agrega un enlace o un archivo como evidencia.');
    await put('activities', a.id, { ...a, result: r, verifiedBy: null }); log(`registró el resultado de ${a.name}`); closeDlg(); toast('Resultado enviado. Otra persona debe verificarlo.');
  },
};
const armed = (el, t) => { if (el.dataset.arm) return true; el.dataset.arm = 1; el.textContent = t; setTimeout(() => { if (el.isConnected) { delete el.dataset.arm; } }, 5000); return false; };
const ACT = {
  go(v) { S.view = v; if (v === 'cuerpo') S.who = S.me; closeDlg(); render(); scrollTo(0, 0); }, dlg: (n, a) => openDlg(n, a), close: closeDlg,
  me(id) { S.me = id; S.who = id; mem.set('me', id); closeDlg(); render(); scrollTo(0, 0); if (!mem.get('how')) { mem.set('how', '1'); openDlg('how'); } }, who(id) { S.who = id; render(); }, see(id) { S.who = id; S.view = 'cuerpo'; render(); scrollTo(0, 0); },
  bodyMode(v) { S.bodyMode = v; render(); }, metric(v) { S.metric = v; render(); }, cmp(v) { S.cmp = v; render(); }, filter(v) { S.filter = v; render(); }, tab(v) { S.tab = v; render(); }, lvl(v) { S.lvl = v; render(); }, guideOf(v) { S.guide = v; render(); }, simTab(v) { S.simTab = v; render(); }, clock(v) { S.clock = v; render(); }, side(v) { S.side = v; render(); }, zone(v) { S.zone = v; render(); },
  reg() { S.tab = 'registro'; S.filter = 'todos'; ACT.go('retos'); }, level(n) { S.lvl = n; ACT.guide(); },
  guide() { S.tab = 'guia'; S.guide = S.me; ACT.go('retos'); }, simSport() { S.simTab = 'deporte'; ACT.go('simular'); },
  simAdd(k) { S.wz = { d: Catalog.byKey(k).discipline, key: k }; ACT.simSport(); },
  wzD(i) { S.wz = { d: Catalog.disciplines[i].name }; simDraw(); }, wzK(k) { S.wz.key = k; simDraw(); }, wzR(r) { sim.ev.push({ key: S.wz.key, r }); S.wz = { done: true }; simDraw(); }, wzNew() { S.wz = null; simDraw(); }, wzBack() { S.wz = S.wz.key ? { d: S.wz.d } : null; simDraw(); },
  propose(k) { openDlg('activity', undefined, [['a-disc', Catalog.byKey(k).discipline], ['a-key', k]]); },
  vote: (r, y, el) => busy(el, async () => { await put('votes', `${r}_${S.me}`, { rule: r, pid: S.me, yes: y === '1', at: Date.now() }); log(`votó ${y === '1' ? 'sí' : 'no'} a "${Rules.PROPOSALS.find(p => p.id === r).title}"`); }),
  appr: (id, y, el) => busy(el, async () => { const a = raw.activities.find(x => x.id === id); await put('approvals', `${id}_${S.me}`, { aid: id, pid: S.me, rev: a.rev, yes: y === '1', date: today(), at: Date.now() }); log(`${y === '1' ? 'aprobó' : 'rechazó'} ${a.name}`); }),
  verify: (id, _, el) => { if (armed(el, 'Vi la evidencia, confirmar')) busy(el, async () => { const a = raw.activities.find(x => x.id === id); await put('activities', id, { ...a, verifiedBy: S.me, verifiedAt: Date.now() }); log(`verificó ${a.name}`); }); },
  delM: (id, _, el) => { if (armed(el, 'Toca otra vez para eliminar')) busy(el, async () => { const m = raw.measurements.find(x => x.id === id); await store.del('measurements', id); log(`eliminó su medición del ${day(m.date)}`); closeDlg(); toast('Medición eliminada'); }); },
  cancelA: (id, _, el) => { if (armed(el, 'Toca otra vez para cancelar')) busy(el, async () => { const a = raw.activities.find(x => x.id === id); await put('activities', id, { ...a, cancelled: true }); log(`canceló ${a.name}`); closeDlg(); }); },
  withdraw: (_, __, el) => { if (armed(el, 'Toca otra vez para confirmar')) busy(el, async () => { const w = !person(S.me).withdrawn; await put('participants', S.me, { ...doc(S.me), withdrawn: w }); log(w ? 'se retiró del reto' : 'volvió al reto'); closeDlg(); }); },
  simReset() { mem.set('sim:' + S.me, ''); sim = null; S.wz = null; simDraw(); }, simClear(k) { sim.a[k] = sim.b[k] = null; simDraw(); $('#s-a-' + k).focus(); }, simDel(i) { sim.ev.splice(i, 1); if (S.wz?.done) S.wz = null; simDraw(); },
  claude: (_, __, el) => busy(el, async () => { el.textContent = 'Leyendo…'; try { const d = await reader(importFile.img); fill(importFile.slot, d); el.textContent = Object.keys(d).length ? 'Listo, revisa los datos' : 'No encontró datos'; } catch { el.textContent = 'No se pudo leer'; } }),
  export: (_, __, el) => busy(el, () => store.save(`ascend-${today()}.json`, JSON.stringify({ app: 'ascend-challenge', version: 1, data: raw }, null, 1))),
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; e.preventDefault(); const [a, x, y] = b.dataset.act.split(':'); y === undefined ? ACT[a](x, undefined, b) : ACT[a](x, y, b); });
document.addEventListener('toggle', e => { const k = e.target.dataset?.k; if (k) (S.open ||= new Set())[e.target.open ? 'add' : 'delete'](k); }, true);
document.addEventListener('submit', e => { e.preventDefault(); busy(e.submitter, () => SUBMIT[e.target.id](e.target)); });
document.addEventListener('input', e => {
  const t = e.target; if (t.dataset.sb) { const v = parseFloat(t.value); sim.b[t.dataset.sb] = Number.isFinite(v) && v > 0 ? v : null; document.querySelectorAll(`[data-sb=${t.dataset.sb}]`).forEach(o => { if (o !== t) o.value = t.value; }); simOut(); }
  if (/^m-(weight|bf|ffm|waist|fold)\d$/.test(t.id)) official();
});
document.addEventListener('change', e => {
  const t = e.target; if (t.dataset.sa) { const v = parseFloat(t.value); if (v > 0) { sim.a[t.dataset.sa] = sim.b[t.dataset.sa] = v; simDraw(); } }
  if (t.id === 'm-phase') official(); if (t.id === 'a-disc') { $('#a-key').value = ''; $('#a-key').dataset.v = ''; actInfo(); } if (t.id === 'a-key') actInfo();
  if (t.id === 'm-file' && t.files[0]) { importFile(t.files[0]); t.value = ''; }
  if (t.id === 'g-photo' && t.files[0]) busy(t, async () => { const id = await store.upload(await shrink(t.files[0], 480, true)); if (!id) throw new Error('Tu acceso no permite subir fotos. Pide que te inviten como editor.'); await put('participants', S.me, { ...doc(S.me), photo: id }); openDlg('goals'); toast('Foto actualizada'); });
  if ('import' in t.dataset && t.files[0]) busy(t, async () => { let j; try { j = JSON.parse(await t.files[0].text()); } catch { } t.value = ''; if (j?.app !== 'ascend-challenge') throw new Error('Ese archivo no es una exportación de esta app.'); let n = 0; for (const c of Store.COLLS) for (const x of j.data[c] || []) if (/^[\w.-]{1,80}$/.test(x.id) && !raw[c].some(o => o.id === x.id)) { await put(c, x.id, x); n++; } toast(`${n} registros agregados. Lo que ya existía no cambió.`); });
});

/* ---------- pintar ---------- */
const NAV = [['inicio', 'Inicio', 'home'], ['cuerpo', 'Medidas', 'ruler'], ['retos', 'Retos', 'flag'], ['grupo', 'Ranking', 'cup'], ['simular', 'Simular', 'sim']];
function charts() {
  document.querySelectorAll('[data-chart]').forEach(el => {
    if (el.dataset.chart === 'trend') { const id = S.who || S.me, p = person(id); Charts.line(el, [{ name: p.name, color: p.color, pts: measures(id).filter(m => m[S.metric] != null).map(m => ({ x: m.date, y: m[S.metric] })) }], { goal: p.goals?.[S.metric] ?? null, unit: METRICS[S.metric].unit, to: cfg().finalDate }); }
    else Charts.line(el, people().map(p => ({ name: p.name, color: p.color, pts: measures(p.id).filter(m => m[S.cmp] != null).map(m => ({ x: m.date, y: m[S.cmp] })) })), { unit: METRICS[S.cmp].unit });
  });
}
let shown = '';
function render() {
  document.documentElement.style.setProperty('--m', MOD[S.view]);
  main.classList.toggle('in', shown !== S.view + S.me); shown = S.view + S.me;
  $('#nav').innerHTML = NAV.map(([k, t, i]) => `<button data-act="go:${k}" ${S.view === k ? 'aria-current="page"' : ''}>${ic(i)}<span>${t}</span></button>`).join('');
  if (!S.me || !person(S.me)) { S.me = null; if (!dlg.open) openDlg('who'); return; }
  const v = VIEWS[S.view](), warn = { loading: 'Cargando los datos…', slow: 'Los datos tardan en llegar. Lo que ves puede estar desactualizado.', error: 'Se perdió la conexión con los datos. Vuelve a abrir la app.' }[S.status];
  main.innerHTML = `<div class="top"><div><svg class="logo" viewBox="0 0 786 106" role="img" aria-label="ASCEND"><use href="#logo" width="786" height="106"/></svg><h1>${S.view === 'inicio' ? '' : `<span class="badge">${ic({ cuerpo: 'ruler', retos: 'flag', grupo: 'cup', simular: 'sim', reglas: 'check' }[S.view])}</span>`}${v.title}</h1><p class="s" style="margin-top:6px">${v.sub}</p></div>${v.act || ''}${av(person(S.me), 'data-act="go:reglas" aria-label="Reglas, perfil y ajustes" title="Reglas, perfil y ajustes"', 'button')}</div>${warn ? `<p class="note" style="margin-bottom:16px">${warn}</p>` : ''}${store?.mode === 'local' && S.view === 'inicio' ? '<p class="note" style="margin-bottom:16px">Modo local: lo que registres queda solo en este navegador.</p>' : ''}<div class="grid">${v.html}</div>`;
  v.after?.(); charts();
}
let q; const later = () => { clearTimeout(q); q = setTimeout(() => { if (S.view === 'simular' && $('#simIn')?.childElementCount && S.status === 'ready' && !document.querySelector('main>.note')) return; render(); }, 40); };
addEventListener('resize', (() => { let w = innerWidth; return () => { if (innerWidth !== w) { w = innerWidth; charts(); } }; })());
setInterval(() => document.querySelectorAll('[data-count]').forEach(e => { const l = left(e.dataset.count), c = e.querySelector('.ck'); if (!l) { if (c) render(); return; } c.textContent = clockText(l); e.querySelector('.lt').textContent = leftText(l); }), 1000);

const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ view: S.view, who: S.who, me: S.me, dlg: S.dlg && { ...S.dlg, vals: [...dlg.querySelectorAll('input[id]:not([type=file]),select[id]')].map(e => [e.id, e.type === 'checkbox' ? e.checked : e.value]) } }));
const boot = d => {
  if (VIEWS[d?.view]) S.view = d.view; if (d?.me) S.me = d.me; if (d?.who) S.who = d.who; render(); if (d?.dlg && S.me) openDlg(d.dlg.name, d.dlg.arg, d.dlg.vals);
  Store.open((c, docs) => { raw[c] = docs; later(); }, s => { S.status = s; later(); }).then(s => { store = s; later(); });
  Importer.claudeReader().then(r => { reader = r; });
};
hot?.ready ? hot.ready(boot) : boot(hot?.data);
})();
