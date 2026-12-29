/* Gráficas y figura corporal en SVG. Los textos que vienen de datos entran ya escapados o con textContent. */
(function (root) {
  const fmt = (v, d = 1) => v == null ? '—' : Number(v).toLocaleString('es-EC', { minimumFractionDigits: 0, maximumFractionDigits: d });
  const day = d => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x).toLocaleDateString('es-EC', { day: 'numeric', month: 'short' }).replace('.', ''); };
  /* series: [{name, color, pts:[{x:'AAAA-MM-DD', y}]}] ; opt: {goal, unit, dec, from, to} */
  function line(el, series, opt = {}) {
    series = series.filter(s => s.pts.length);
    const W = el.clientWidth, H = el.clientHeight; if (!W || !series.length) return;
    const T = d => Date.parse(d), all = series.flatMap(s => s.pts), ys = all.map(p => p.y).concat(opt.goal ?? []);
    let x0 = Math.min(...all.map(p => T(p.x)), T(opt.from || all[0].x)), x1 = Math.max(...all.map(p => T(p.x)), T(opt.to || all[0].x));
    if (x1 - x0 < 864e5) { x0 -= 7 * 864e5; x1 += 7 * 864e5; }
    let a = Math.min(...ys), b = Math.max(...ys); const pad = Math.max((b - a) * .18, .5); a -= pad; b += pad;
    const step = [.1, .2, .5, 1, 2, 5, 10, 20, 50].find(s => (b - a) / s <= 5) || 100, L = 40, R = 14, Tp = 12, B = 28;
    const X = t => L + (t - x0) / (x1 - x0) * (W - L - R), Y = v => Tp + (b - v) / (b - a) * (H - Tp - B);
    let g = '';
    for (let v = Math.ceil(a / step) * step; v <= b; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#343b78"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
    const n = W > 480 ? 4 : 2, iso = t => new Date(t).toISOString().slice(0, 10);
    for (let i = 0; i <= n; i++) g += `<text x="${X(x0 + (x1 - x0) * i / n)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === n ? 'end' : 'middle'}">${day(iso(x0 + (x1 - x0) * i / n))}</text>`;
    if (opt.goal != null) g += `<line x1="${L}" x2="${W - R}" y1="${Y(opt.goal)}" y2="${Y(opt.goal)}" stroke="#fff" stroke-width="1.5" stroke-dasharray="2 5" stroke-linecap="round"/><text x="${W - R}" y="${Y(opt.goal) - 7}" text-anchor="end" style="fill:#fff">Objetivo ${fmt(opt.goal)}</text>`;
    series.forEach(s => {
      g += `<path fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" d="M${s.pts.map(p => X(T(p.x)) + ' ' + Y(p.y)).join('L')}"/>`;
      s.pts.forEach(p => g += `<circle cx="${X(T(p.x))}" cy="${Y(p.y)}" r="5" fill="${s.color}" stroke="#1b2050" stroke-width="2"/>`);
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tendencia por fecha"><g>${g}</g><line class="cur" y1="${Tp}" y2="${H - B}" stroke="#fff" opacity="0"/></svg><div class="tip" hidden></div>`;
    const tip = el.querySelector('.tip'), cur = el.querySelector('.cur'), dates = [...new Set(all.map(p => p.x))];
    const hide = () => { tip.hidden = true; cur.setAttribute('opacity', 0); };
    el.onpointermove = el.onpointerdown = e => {
      const px = e.clientX - el.getBoundingClientRect().left;
      const d = dates.reduce((m, k) => Math.abs(X(T(k)) - px) < Math.abs(X(T(m)) - px) ? k : m), cx = X(T(d));
      cur.setAttribute('x1', cx); cur.setAttribute('x2', cx); cur.setAttribute('opacity', .5);
      tip.replaceChildren(); const h = document.createElement('b'); h.textContent = day(d); tip.append(h);
      series.forEach(s => s.pts.filter(p => p.x === d).forEach(p => { const r = document.createElement('div'), i = document.createElement('i'); i.className = 'dot'; i.style.setProperty('--c', s.color); r.append(i, `${s.name}: ${fmt(p.y, 2)} ${opt.unit || ''}`); tip.append(r); }));
      tip.hidden = false; tip.style.top = '6px'; tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, cx - tip.offsetWidth / 2)) + 'px';
    };
    el.onpointerleave = hide;
  }
  /* Medidor de barras, 0 a max */
  function gauge(v, max, note) {
    const n = 25, on = v == null ? 0 : Math.round(v / max * n); let s = '';
    for (let i = 0; i < n; i++) s += `<rect x="96" y="4" width="8" height="24" rx="4" fill="#171b40" opacity="${i < on ? 1 : .2}" transform="rotate(${-90 + i * 180 / (n - 1)} 100 100)"/>`;
    return `<svg class="gauge" viewBox="0 0 200 116" role="img" aria-label="${v == null ? 'Puntaje total pendiente' : 'Puntaje total ' + fmt(v, 2) + ' de ' + max}">${s}<text x="100" y="88" text-anchor="middle" font-size="${v == null ? 24 : 38}" font-weight="700" fill="#171b40">${v == null ? 'Pendiente' : fmt(v, 2)}</text><text x="100" y="109" text-anchor="middle" font-size="13" font-weight="500" fill="#171b40">${note ? note : `de ${max} puntos`}</text></svg>`;
  }
  /* Figura propia, de frente y de espalda. Cada músculo toma el color de su zona, porque el equipo mide cinco zonas y no músculos sueltos.
     seg: {bi,bd,t,pi,pd} en % del valor estándar. mode 'muscle' | 'fat'. o: {back, zone, tap} */
  const DELT = 'M200 104C222 104 236 120 236 142C228 146 220 140 214 132C208 124 202 114 200 104Z', UPPER = 'M214 137C224 145 233 149 236 158C238 176 238 190 234 204C226 200 218 184 214 166Z', FORE = 'M225 208C232 212 240 208 243 206C250 226 252 250 249 284L238 286C230 260 225 236 225 208Z';
  const MUS = {
    front: { arm: [DELT, UPPER, FORE],
      torso: ['M152 92L164 91C172 98 186 100 196 104C184 108 166 108 152 107Z', 'M152 114C166 108 186 108 198 114C206 124 208 136 202 148C190 160 166 160 152 152Z', 'M152 161H172Q176 161 176 165V177Q176 181 172 181H152Z', 'M152 185H172Q176 185 176 189V203Q176 207 172 207H152Z', 'M152 211H172Q176 211 176 215V227Q176 231 172 231H152Z', 'M152 235H176C174 256 166 274 152 286Z', 'M180 163C190 161 198 157 202 153C204 176 208 200 206 226C200 232 190 234 180 232Z', 'M180 237C190 239 198 238 203 235C199 252 199 262 199 274L171 284C178 270 180 254 180 237Z'],
      leg: ['M187 296C198 291 202 288 203 292C208 322 205 356 198 384C190 380 186 372 184 360C180 336 182 314 187 296Z', 'M164 303C172 299 178 298 183 298C178 318 176 340 180 368C174 378 170 374 168 366C162 344 160 322 164 303Z', 'M154 307L160 305C156 326 160 350 166 374C168 386 166 394 164 396C158 370 154 338 154 307Z', 'M168 412C164 446 166 482 172 512L180 512C178 478 176 444 178 412Z', 'M183 412C190 408 196 408 198 412C202 436 198 468 188 512L184 512C182 478 180 444 183 412Z'] },
    back: { arm: [DELT, UPPER, FORE],
      torso: ['M152 86L163 92C174 100 188 102 198 106C186 116 172 124 164 140C158 154 154 170 152 190Z', 'M168 140C174 126 188 116 200 110C208 122 208 136 204 148C192 154 178 152 168 146Z', 'M165 151C178 159 194 160 203 154C206 180 210 204 207 222C196 228 184 232 172 240C162 222 156 206 155 194C160 178 162 164 165 151Z', 'M152 202C158 222 166 236 171 246C168 258 162 264 152 268Z', 'M152 274C164 266 186 254 198 248C202 262 203 282 200 298C188 308 166 310 152 302Z'],
      leg: ['M180 314C190 312 200 306 203 302C207 330 203 362 196 390C188 386 182 380 180 370Z', 'M155 312C164 316 172 316 176 315L176 372C174 386 168 392 165 392C158 366 154 338 155 312Z', 'M183 404C192 398 200 404 201 416C202 440 196 462 186 474C182 452 181 428 183 404Z', 'M166 410C170 400 178 402 179 408C180 432 178 456 174 474C166 456 163 432 166 410Z', 'M172 482L188 482L185 516L174 516Z'] },
  };
  function figure(seg, mode, m, o = {}) {
    const hue = mode === 'fat' ? [255, 122, 178] : [46, 242, 200], lo = mode === 'fat' ? 80 : 85, hi = mode === 'fat' ? 240 : 118;
    const f = k => { const v = seg && seg[k]; if (v == null) return '#4a5296'; const t = .3 + .7 * Math.max(0, Math.min(1, (v - lo) / (hi - lo))); return `rgb(${hue.map((c, i) => Math.round([38, 44, 99][i] + (c - [38, 44, 99][i]) * t))})`; };
    const base = { arm: 'M205 103C228 105 238 126 237 152L243 205C252 226 253 250 251 288L255 316C254 328 244 330 240 319L236 290C228 262 225 238 224 212L211 160C204 142 200 120 205 103Z', leg: 'M153 300L200 284C209 322 206 368 197 404C205 432 201 470 189 516L190 530C200 538 205 545 201 549L170 549C166 540 168 528 169 516C162 482 160 446 164 410C156 376 153 338 153 300Z', torso: 'M136 80L136 90C126 99 110 100 97 104C92 122 95 142 100 158C107 184 111 206 109 228C104 246 100 262 100 279L147 296L153 296L200 279C200 262 196 246 191 228C189 206 193 184 200 158C205 142 208 122 203 104C190 100 174 99 164 90L164 80Z' };
    const S = MUS[o.back ? 'back' : 'front'], mir = 'transform="matrix(-1 0 0 1 300 0)"', set = p => S[p].map(d => `<path d="${d}"/>`).join('');
    const zone = (k, p, flip) => `<g class="zone ${o.zone === k ? 'sel' : ''}" ${o.tap ? `data-act="zone:${k}"` : ''}><path class="skin" d="${base[p]}" ${flip ? mir : ''}/><g class="mus" fill="${f(k)}">${p === 'torso' ? set(p) + `<g ${mir}>${set(p)}</g>` : `<g ${flip ? mir : ''}>${set(p)}</g>`}</g></g>`;
    return `<svg class="fig" viewBox="40 8 220 550" role="img" aria-label="Figura corporal ${o.back ? 'de espalda' : 'de frente'} con cinco zonas"><ellipse class="skin" cx="150" cy="46" rx="23" ry="29"/><path class="skin" d="M138 66V90H162V66Z"/>
    ${zone('t', 'torso')}${zone('bi', 'arm', 1)}${zone('bd', 'arm')}${zone('pi', 'leg', 1)}${zone('pd', 'leg')}
    ${o.back ? '' : `<g class="mk"><path d="M108 233C126 243 174 243 192 233" fill="none" stroke="#fff" stroke-width="3" ${m && m.waist ? '' : 'stroke-dasharray="4 6"'}/><circle cx="168" cy="238" r="6" fill="${m && m.fold ? '#fff' : '#1b2050'}" stroke="#fff" stroke-width="2.5"/></g>`}</svg>`;
  }
  root.Charts = { line, gauge, figure, fmt, day };
})(window);
