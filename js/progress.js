/* Fotos de progreso: dibuja la secuencia en un canvas y la exporta como video o como imagen. Todo ocurre en este dispositivo. */
(function (root) {
  const W = 720, H = 960, HOLD = 1500, FADE = 600;
  const load = u => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); if (/^https?:/.test(u)) { i.crossOrigin = 'anonymous'; u += '&cors=1'; } i.src = u; });
  /* Recorte centrado, para que todas las fotos ocupen el mismo cuadro */
  const cover = (g, i, x, y, w, h) => { const k = Math.max(w / i.width, h / i.height), a = w / k, b = h / k; g.drawImage(i, (i.width - a) / 2, (i.height - b) / 2, a, b, x, y, w, h); };
  const text = (g, t, x, y, size, weight = 600, color = '#fff', align = 'left') => { g.font = `${weight} ${size}px Poppins, sans-serif`; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); };
  const LOGO = () => new Path2D([...document.querySelectorAll('#logo path')].map(p => p.getAttribute('d')).join(' '));
  function logo(g, x, y, w) { g.save(); g.translate(x, y); g.scale(w / 786, w / 786); g.translate(-148, -453); g.fillStyle = '#fff'; g.fill(LOGO()); g.restore(); }
  const length = n => n * (HOLD + FADE);
  /* fr: [{img, date, week, note}] */
  function frame(g, fr, t, name) {
    const n = fr.length, i = Math.min(n - 1, Math.floor(t / (HOLD + FADE))), r = t - i * (HOLD + FADE), mix = i < n - 1 ? Math.max(0, (r - HOLD) / FADE) : 0;
    g.globalAlpha = 1; g.fillStyle = '#0c1130'; g.fillRect(0, 0, W, H); cover(g, fr[i].img, 0, 0, W, H);
    if (mix) { g.globalAlpha = mix; cover(g, fr[i + 1].img, 0, 0, W, H); g.globalAlpha = 1; }
    const c = fr[mix > .5 ? i + 1 : i], s = g.createLinearGradient(0, H - 260, 0, H); s.addColorStop(0, '#0c113000'); s.addColorStop(1, '#0c1130f2'); g.fillStyle = s; g.fillRect(0, H - 260, W, 260);
    const q = g.createLinearGradient(0, 0, 0, 130); q.addColorStop(0, '#0c1130b3'); q.addColorStop(1, '#0c113000'); g.fillStyle = q; g.fillRect(0, 0, W, 130);
    logo(g, 36, 36, 170); text(g, name, W - 36, 58, 24, 500, '#fff', 'right');
    text(g, c.week, 36, H - 92, 46, 700); text(g, c.date + (c.note ? '  ·  ' + c.note : ''), 36, H - 54, 23, 400, '#d5daf7');
    g.fillStyle = '#ffffff40'; g.fillRect(36, H - 32, W - 72, 6); g.fillStyle = '#2ef2c8'; g.fillRect(36, H - 32, (W - 72) * Math.min(1, t / length(n)), 6);
  }
  function play(cv, fr, name, done) {
    const shown = cv.isConnected;
    cv.width = W; cv.height = H; const g = cv.getContext('2d'), t0 = performance.now(), end = length(fr.length); let id, on = true;
    const tick = () => { if (!on || (shown && !cv.isConnected)) return; const t = performance.now() - t0; frame(g, fr, Math.min(t, end - 1), name); if (t >= end) { on = false; done && done(); } else id = requestAnimationFrame(tick); };
    tick(); return () => { on = false; cancelAnimationFrame(id); };
  }
  const canRecord = () => !!(root.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
  function record(fr, name, cv) {
    return new Promise((ok, no) => {
      const type = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); if (!type) return no(new Error('Este navegador no puede crear el video.'));
      cv.width = W; cv.height = H; const rec = new MediaRecorder(cv.captureStream(30), { mimeType: type, videoBitsPerSecond: 5e6 }), out = [];
      rec.ondataavailable = e => e.data.size && out.push(e.data); rec.onerror = () => no(new Error('No se pudo crear el video.')); rec.onstop = () => ok({ blob: new Blob(out, { type: type.split(';')[0] }), ext: type.includes('mp4') ? 'mp4' : 'webm' });
      rec.start(); play(cv, fr, name, () => setTimeout(() => rec.stop(), 150));
    });
  }
  /* Tarjeta de antes y después, 1080 x 1350 */
  function card(a, b, name, rows) {
    const h = rows.length ? 820 : 1050, y = 160 + h;
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1080; c.height = 1350;
    const s = g.createLinearGradient(0, 0, 1080, 1350); s.addColorStop(0, '#0f4b4e'); s.addColorStop(.45, '#0c1130'); s.addColorStop(1, '#1f3a9c'); g.fillStyle = s; g.fillRect(0, 0, 1080, 1350);
    logo(g, 60, 62, 300); text(g, name, 1020, 98, 34, 600, '#fff', 'right');
    [[a, 60], [b, 550]].forEach(([f, x]) => { g.save(); g.beginPath(); g.roundRect(x, 160, 470, h, 36); g.clip(); cover(g, f.img, x, 160, 470, h); const q = g.createLinearGradient(0, y - 180, 0, y); q.addColorStop(0, '#0c113000'); q.addColorStop(1, '#0c1130e6'); g.fillStyle = q; g.fillRect(x, y - 180, 470, 180); g.restore(); g.strokeStyle = '#ffffff59'; g.lineWidth = 2; g.beginPath(); g.roundRect(x, 160, 470, h, 36); g.stroke(); text(g, f.week, x + 28, y - 62, 38, 700); text(g, f.date, x + 28, y - 26, 24, 400, '#d5daf7'); });
    rows.slice(0, 3).forEach((r, i) => { const x = 60 + i * 327; g.fillStyle = '#ffffff1f'; g.beginPath(); g.roundRect(x, 1020, 306, 190, 30); g.fill(); text(g, r[0], x + 26, 1066, 25, 400, '#d5daf7'); text(g, r[1], x + 26, 1126, 46, 700, '#2ef2c8'); text(g, r[2], x + 26, 1172, 23, 400, '#d5daf7'); });
    text(g, 'Intensity · Intention · Action', 540, 1290, 26, 500, '#d5daf7', 'center');
    return new Promise(r => c.toBlob(r, 'image/jpeg', .92));
  }
  root.Progress = { load, play, record, canRecord, card, W, H };
})(window);
