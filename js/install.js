/* Tutorial para poner la app en la pantalla de inicio. Un paso a la vez, con la pantalla del teléfono dibujada en HTML. */
(function (root) {
  /* La dirección sale de js/config.js, para que los dibujos coincidan con el enlace real */
  const U = new URL((root.ASCEND && root.ASCEND.app) || 'https://ascend-challenge/'), HOST = U.host, SHORT = U.pathname.replace(/\//g, '') || HOST.split('.')[0];
  const G = {
    share: '<path d="M12 15V3.500M8 7l4-4 4 4M8 10.500H6V21h12V10.500h-2"/>', dots: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.200"/>', dotsV: '<path d="M12 5v.01M12 12v.01M12 19v.01" stroke-width="3.200"/>',
    back: '<path d="M14.500 5l-7 7 7 7"/>', plus: '<rect x="4" y="4" width="16" height="16" rx="4.500"/><path d="M12 8.500v7M8.500 12h7"/>', copy: '<rect x="8" y="8" width="12" height="13" rx="2.500"/><path d="M16 5.500V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2"/>',
    glasses: '<circle cx="6.500" cy="14" r="3.500"/><circle cx="17.500" cy="14" r="3.500"/><path d="M10 14a2 2 0 0 1 4 0"/>', mark: '<path d="M6 3.500h12V21l-6-4.500L6 21z"/>', tab: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 9v6M9 12h6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', star: '<path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1.100 5.900-5.300-2.900-5.300 2.900 1.100-5.900L3.500 9.700l5.900-.8z"/>', phone: '<rect x="6.500" y="2.500" width="11" height="19" rx="2.500"/><path d="M12 7.500v6M9.500 11l2.500 2.500 2.500-2.500"/>',
  };
  const g = k => `<svg class="g" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${G[k]}</svg>`;
  const icon = (c = '') => `<span class="ph-app ${c}"><svg viewBox="262 327 556 426" aria-hidden="true"><use href="#mark" x="262" y="327" width="556" height="426"/></svg></span>`;
  const hot = (cls, body) => `<span class="${cls} ph-hot">${body}</span>`;
  const li = (k, t, on) => on ? hot('ph-li', g(k) + t) : `<span class="ph-li">${g(k)}${t}</span>`;
  const time = '<span class="ph-time"><b>9:41</b><i></i></span>';
  const page = `<span class="ph-page"><svg viewBox="0 0 786 106"><use href="#logo" width="786" height="106"/></svg><b>Entra al reto</b><i></i><i class="b"></i></span>`;
  const home = n => `<span class="ph-home">${Array.from({ length: 12 }, (_, i) => i === n ? `<span class="ph-slot">${hot('ph-in', icon())}<em>ASCEND</em></span>` : `<span class="ph-slot"><i class="v${i % 5}"></i></span>`).join('')}</span><span class="ph-dock"><i class="v1"></i><i class="v3"></i><i class="v0"></i><i class="v4"></i></span>`;
  const STEPS = {
    ios: [
      ['Abre el enlace del grupo en Safari', 'Si se abrió dentro de otra app, copia el enlace y pégalo en Safari.', '', `${page}<span class="ph-bar"><span class="ph-c">${g('back')}</span>${hot('ph-url', SHORT)}<span class="ph-c">${g('dots')}</span></span>`],
      ['Toca los tres puntos y luego Compartir', 'Los tres puntos están abajo a la derecha.', '¿No los ves? Toca el cuadrado con la flecha hacia arriba.', `${page}<span class="ph-menu">${li('share', 'Compartir', 1)}${li('mark', 'Agregar marcador')}${li('tab', 'Pestaña nueva')}</span><span class="ph-bar"><span class="ph-c">${g('back')}</span><span class="ph-url">${SHORT}</span><span class="ph-c on">${g('dots')}</span></span>`],
      ['Baja y elige «Agregar a Inicio»', 'Desliza la lista hacia arriba hasta verla.', 'En algunos iPhone dice «Añadir a pantalla de inicio».', `${page}<span class="ph-dim"></span><span class="ph-sheet"><span class="ph-hd">${icon('s')}<span><b>ASCEND</b><small>${HOST}</small></span></span>${li('copy', 'Copiar')}${li('glasses', 'Agregar a Lecturas')}${li('star', 'Agregar a Favoritos')}${li('plus', 'Agregar a Inicio', 1)}</span>`],
      ['Toca «Agregar»', 'Está arriba a la derecha.', 'Deja activado «Abrir como app web» si aparece.', `<span class="ph-form"><span class="ph-fh"><span class="ph-c">${g('x')}</span><b>Agregar a Inicio</b>${hot('ph-add', 'Agregar')}</span><span class="ph-name">${icon('s')}<span><b>ASCEND</b><small>${HOST}</small></span></span><span class="ph-sw">Abrir como app web<i></i></span></span>`],
      ['Ábrela desde su botón', 'La primera vez escribe la clave del grupo y elige tu nombre.', 'Desde ahí entra siempre directo, como cualquier app.', home(5)],
    ],
    android: [
      ['Abre el enlace del grupo en Chrome', 'Es el mismo enlace que usan los demás.', '', `<span class="ph-bar top">${hot('ph-url', SHORT)}<span class="ph-c">${g('dotsV')}</span></span>${page}`],
      ['Toca los tres puntos', 'Están arriba a la derecha.', '', `<span class="ph-bar top"><span class="ph-url">${SHORT}</span>${hot('ph-c', g('dotsV'))}</span>${page}`],
      ['Elige «Agregar a la pantalla principal»', 'Después confirma con «Instalar» o «Agregar».', 'En algunos teléfonos la opción dice «Instalar app».', `<span class="ph-bar top"><span class="ph-url">${SHORT}</span><span class="ph-c">${g('dotsV')}</span></span>${page}<span class="ph-menu up">${li('tab', 'Pestaña nueva')}${li('star', 'Favoritos')}${li('phone', 'Agregar a la pantalla principal', 1)}${li('share', 'Compartir')}</span>`],
      ['Ábrela desde su botón', 'La primera vez escribe la clave del grupo y elige tu nombre.', 'Desde ahí entra siempre directo, como cualquier app.', home(5)],
    ],
  };
  /* k: ios o android. i: paso. o: { note, act } */
  function view(k, i, note = '') {
    const L = STEPS[k], n = L.length, [t, s, tip, scr] = L[i = Math.max(0, Math.min(n - 1, i))], last = i === n - 1;
    return `<div class="tut${i ? '' : ' first'}"><div class="tut-pick" role="group" aria-label="Tipo de teléfono">${[['ios', 'iPhone'], ['android', 'Android']].map(([q, l]) => `<button type="button" data-act="phone:${q}" aria-pressed="${q === k}">${l}</button>`).join('')}</div>
      <div class="ph ${k}" aria-hidden="true"><div class="ph-scr s${i}">${k === 'ios' ? '<i class="ph-isl"></i>' : ''}${time}${scr}</div></div>
      <div class="tut-tx" aria-live="polite"><p class="tut-n">Paso ${i + 1} de ${n}</p><h3>${t}</h3><p>${s}</p>${tip ? `<p class="tut-tip">${tip}</p>` : ''}</div>
      <div class="tut-nav"><div class="tut-prog" aria-hidden="true">${L.map((_, q) => `<i class="${q <= i ? 'on' : ''}"></i>`).join('')}</div><div class="tut-btns">${i ? `<button type="button" class="btn soft" data-act="step:${i - 1}">Atrás</button>` : ''}<button type="button" class="btn" data-act="${last ? 'close' : `step:${i + 1}`}">${last ? 'Listo' : 'Siguiente'}</button></div></div>
      ${note ? `<p class="tut-note">${note}</p>` : ''}</div>`;
  }
  root.Install = { view };
})(this);
