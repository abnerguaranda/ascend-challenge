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
  function gauge(v, max) {
    const n = 25, on = v == null ? 0 : Math.round(v / max * n); let s = '';
    for (let i = 0; i < n; i++) s += `<rect x="96" y="4" width="8" height="24" rx="4" fill="#171b40" opacity="${i < on ? 1 : .2}" transform="rotate(${-90 + i * 180 / (n - 1)} 100 100)"/>`;
    return `<svg class="gauge" viewBox="0 0 200 116" role="img" aria-label="${v == null ? 'Puntaje total pendiente' : 'Puntaje total ' + fmt(v, 2) + ' de ' + max}">${s}<text x="100" y="88" text-anchor="middle" font-size="${v == null ? 24 : 38}" font-weight="700" fill="#171b40">${v == null ? 'Pendiente' : fmt(v, 2)}</text><text x="100" y="109" text-anchor="middle" font-size="13" font-weight="500" fill="#171b40">de ${max} puntos</text></svg>`;
  }
  /* seg: {bi,bd,t,pi,pd} en % del valor estándar. mode 'muscle' | 'fat' */
  function figure(seg, mode, m) {
    const hue = mode === 'fat' ? [240, 96, 90] : [46, 242, 200], lo = mode === 'fat' ? 80 : 85, hi = mode === 'fat' ? 240 : 118;
    const f = k => { const v = seg && seg[k]; if (v == null) return '#39407f'; const t = .3 + .7 * Math.max(0, Math.min(1, (v - lo) / (hi - lo))); return `rgb(${hue.map((c, i) => Math.round([38, 44, 99][i] + (c - [38, 44, 99][i]) * t))})`; };
    const arm = 'M205 103C228 105 238 126 237 152L243 205C252 226 253 250 251 288L255 316C254 328 244 330 240 319L236 290C228 262 225 238 224 212L211 160C204 142 200 120 205 103Z';
    const leg = 'M153 300L200 284C209 322 206 368 197 404C205 432 201 470 189 516L190 530C200 538 205 545 201 549L170 549C166 540 168 528 169 516C162 482 160 446 164 410C156 376 153 338 153 300Z';
    const torso = 'M136 80L136 90C126 99 110 100 97 104C92 122 95 142 100 158C107 184 111 206 109 228C104 246 100 262 100 279L147 296L153 296L200 279C200 262 196 246 191 228C189 206 193 184 200 158C205 142 208 122 203 104C190 100 174 99 164 90L164 80Z';
    const mir = 'transform="matrix(-1 0 0 1 300 0)"';
    const cut = '#1b2050', ln = `fill="none" stroke="${cut}" stroke-width="2.4" stroke-linecap="round" opacity=".75"`;
    const half = `<path d="M152 116C168 112 188 114 196 128C196 146 176 156 152 148"/><path d="M196 160C188 172 178 176 168 176"/><path d="M194 186C186 194 180 196 172 196"/><path d="M190 212C184 218 178 219 172 218"/><path d="M194 262C182 272 168 284 160 292"/>`;
    const limb = `<path d="M216 130C222 138 226 148 226 160"/><path d="M232 216C238 232 241 252 241 270"/><path d="M182 312C188 340 186 368 180 392"/><path d="M168 396C174 404 186 404 194 396"/><path d="M184 424C190 446 186 474 180 494"/>`;
    return `<svg class="fig" viewBox="40 8 220 550" role="img" aria-label="Figura corporal con cinco zonas"><ellipse cx="150" cy="46" rx="23" ry="29" fill="#39407f"/><path d="M138 70L138 88C146 95 154 95 162 88L162 70C154 78 146 78 138 70Z" fill="#39407f"/>
    <path d="${torso}" fill="${f('t')}"/><path d="${arm}" ${mir} fill="${f('bi')}"/><path d="${arm}" fill="${f('bd')}"/><path d="${leg}" ${mir} fill="${f('pi')}"/><path d="${leg}" fill="${f('pd')}"/>
    <g ${ln}><path d="M150 116L150 284"/>${half}${limb}<g ${mir}>${half}${limb}</g></g>
    <path d="M108 233C126 243 174 243 192 233" fill="none" stroke="#fff" stroke-width="3" ${m && m.waist ? '' : 'stroke-dasharray="4 6"'}/><circle cx="168" cy="${238}" r="6" fill="${m && m.fold ? '#fff' : cut}" stroke="#fff" stroke-width="2.5"/></svg>`;
  }
  root.Charts = { line, gauge, figure, fmt, day };
})(window);
