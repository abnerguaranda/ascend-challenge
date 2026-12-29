/* Adaptador para Supabase con fetch, sin librerías.
   Todo el grupo usa una misma cuenta: la clave del grupo abre la base y cada persona elige su nombre.
   Los cambios de los demás llegan consultando lo nuevo cada pocos segundos y al volver a la app. */
(function (root) {
  const BUCKET = 'reto', KEEP = 'ascend:cloud', WEEK = 604800;
  const keep = v => { try { v === undefined ? 0 : v ? localStorage.setItem(KEEP, JSON.stringify(v)) : localStorage.removeItem(KEEP); return JSON.parse(localStorage.getItem(KEEP)); } catch { return v || null; } };
  const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
  function open(cfg, COLLS, emit, onState) {
    let ses = keep(), since = '', busy = null, again = false, urls = new Map(), ready = false, refreshing = null;
    const data = Object.fromEntries(COLLS.map(c => [c, new Map()]));
    const push = c => emit(c, [...data[c]].map(([id, v]) => ({ ...v, id })));
    const fail = t => Object.assign(new Error(t), { shown: true });
    const net = () => fail('No hay conexión. Revisa tu internet e intenta de nuevo.');
    async function token(grant, body) {
      const r = await fetch(`${cfg.url}/auth/v1/token?grant_type=${grant}`, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw net(); });
      if (!r.ok) throw Object.assign(fail(r.status === 429 ? 'Demasiados intentos. Espera unos minutos.' : r.status < 500 ? 'Esa clave no es correcta.' : 'La base de datos no responde. Intenta en un momento.'), { status: r.status });
      const j = await r.json(); ses = keep({ a: j.access_token, r: j.refresh_token, x: Date.now() + j.expires_in * 1000 }); return ses;
    }
    const lock = () => { ses = keep(null); onState('key'); };
    /* Una sola renovación a la vez; si otra pestaña ya renovó, se usa esa */
    const auth = async force => {
      if (!ses) { onState('key'); throw fail('Escribe la clave del grupo para entrar.'); }
      if (!force && ses.x - Date.now() > 60000) return ses.a;
      refreshing ||= (async () => { const now = keep(); if (now && now.a !== ses.a && now.x - Date.now() > 60000) return ses = now; try { return await token('refresh_token', { refresh_token: ses.r }); } catch (e) { if (e.status >= 400 && e.status < 500 && e.status !== 429) { lock(); throw fail('Vuelve a escribir la clave del grupo.'); } throw e; } })().finally(() => { refreshing = null; });
      return (await refreshing).a;
    };
    async function call(path, o = {}, retry) {
      const t = await auth(retry), r = await fetch(cfg.url + path, { ...o, headers: { apikey: cfg.key, Authorization: 'Bearer ' + t, ...o.headers } }).catch(() => { throw net(); });
      if (r.status === 401 && !retry) return call(path, o, true);
      if (!r.ok) { const j = await r.json().catch(() => ({})); if (!retry && /jwt|exp claim/i.test(j.message)) return call(path, o, true); throw fail(r.status === 413 ? 'El archivo es muy pesado. El máximo es 20 MB.' : r.status === 403 ? 'La base no permitió guardar.' : j.message ? 'No se pudo guardar: ' + j.message : 'La base de datos no responde. Intenta en un momento.'); }
      return r;
    }
    const json = v => ({ body: JSON.stringify(v), headers: { 'Content-Type': 'application/json' } });
    /* Los archivos son privados: se piden enlaces temporales y se reutilizan mientras duren */
    const LINKS = 'ascend:links'; try { const now = Date.now(); urls = new Map(JSON.parse(localStorage.getItem(LINKS) || '[]').filter(x => x[1].x > now + 864e5)); } catch { }
    async function sign(ids) {
      ids = [...new Set(ids)].filter(i => !urls.has(i) || urls.get(i).x < Date.now() + 36e5); if (!ids.length) return false;
      for (let k = 0; k < ids.length; k += 100) {
        const l = await (await call(`/storage/v1/object/sign/${BUCKET}`, { method: 'POST', ...json({ expiresIn: WEEK, paths: ids.slice(k, k + 100).map(i => i.slice(3)) }) })).json();
        l.forEach(x => x.signedURL && urls.set('sb_' + x.path, { u: cfg.url + '/storage/v1' + x.signedURL, x: Date.now() + WEEK * 1000 }));
      }
      try { localStorage.setItem(LINKS, JSON.stringify([...urls])); } catch { } return true;
    }
    const fileIds = (v, out = []) => { if (typeof v === 'string') { if (/^sb_[\w.-]+$/.test(v)) out.push(v); } else if (v && typeof v === 'object') Object.values(v).forEach(x => fileIds(x, out)); return out; };
    async function fetchNew() {
      let rows = [], from = 0, p; const q = since ? `&updated_at=gte.${encodeURIComponent(since)}` : '';
      do { p = await (await call(`/rest/v1/docs?select=coll,id,data,deleted,updated_at&order=updated_at.asc,coll.asc,id.asc&limit=1000&offset=${from}${q}`)).json(); rows.push(...p); from += 1000; } while (p.length === 1000);
      const hit = new Set();
      for (const r of rows) { const m = data[r.coll]; if (!m) continue; if (r.deleted ? m.delete(r.id) : JSON.stringify(m.get(r.id)) !== JSON.stringify(r.data) && m.set(r.id, r.data)) hit.add(r.coll); }
      const all = COLLS.flatMap(c => [...data[c].values()].flatMap(v => fileIds(v))); if (await sign(all).catch(() => false)) COLLS.forEach(c => hit.add(c));
      /* Se retrocede unos segundos para no perder un cambio que se guardó a la vez */
      if (rows.length) since = new Date(Date.parse(rows[rows.length - 1].updated_at) - 5000).toISOString();
      if (!ready) { ready = true; COLLS.forEach(push); } else hit.forEach(push);
      onState('ready');
    }
    const pull = () => { if (busy) { again = true; return busy; } return busy = fetchNew().catch(e => { if (ses) onState(ready ? 'offline' : 'error'); }).then(() => { busy = null; if (again) { again = false; return pull(); } }); };
    const tick = () => { if (ses && document.visibilityState === 'visible') pull(); };
    setInterval(tick, cfg.every || 10000); document.addEventListener('visibilitychange', tick); addEventListener('online', tick);
    if (ses) pull(); else onState('key');
    const write = async (coll, id, v, deleted = false) => { await call('/rest/v1/docs?on_conflict=coll,id', { method: 'POST', body: JSON.stringify({ coll, id, data: v, deleted }), headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' } }); };
    return {
      mode: 'cloud',
      async unlock(k) { await token('password', { email: cfg.user, password: k }); onState('loading'); since = ''; ready = false; await pull(); },
      lock,
      /* Cambia la clave del grupo y cierra la sesión en los demás dispositivos */
      async rekey(key) {
        const t = await auth(), H = { apikey: cfg.key, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' };
        const r = await fetch(`${cfg.url}/auth/v1/user`, { method: 'PUT', headers: H, body: JSON.stringify({ password: key }) }).catch(() => { throw net(); });
        if (!r.ok) { const e = (await r.json().catch(() => ({}))).error_code; throw fail(e === 'same_password' ? 'Esa es la clave actual. Elige otra.' : e === 'weak_password' ? 'Esa clave es muy fácil. Prueba una más larga.' : /reauth/.test(e) || r.status === 401 ? 'Sal en este dispositivo, vuelve a entrar e intenta de nuevo.' : 'No se pudo cambiar la clave. Intenta de nuevo.'); }
        await fetch(`${cfg.url}/auth/v1/logout?scope=others`, { method: 'POST', headers: H }).catch(() => { });
      },
      /* Solo la primera vez: crea la clave del grupo con el código de un solo uso del enlace */
      async create(code, key) {
        const r = await fetch(`${cfg.url}/functions/v1/crear-clave`, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ code, key }) }).catch(() => { throw net(); });
        if (!r.ok) throw fail((await r.json().catch(() => ({}))).message || 'No se pudo crear la clave. Intenta de nuevo.');
      },
      async set(c, id, v) { await write(c, id, v); data[c].set(id, v); push(c); pull(); },
      async del(c, id) { await write(c, id, {}, true); data[c].delete(id); push(c); },
      async upload(blob) {
        const ext = EXT[blob.type]; if (!ext) throw fail('Ese tipo de archivo no se puede subir. Usa una foto o un PDF.');
        const name = `${Store.uid()}${Math.random().toString(36).slice(2, 10)}.${ext}`;
        await call(`/storage/v1/object/${BUCKET}/${name}`, { method: 'POST', body: blob, headers: { 'Content-Type': blob.type, 'Cache-Control': 'max-age=31536000' } }); await sign(['sb_' + name]); return 'sb_' + name;
      },
      fileUrl: id => urls.get(id)?.u || '',
    };
  }
  root.Cloud = { open };
})(window);
