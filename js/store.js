/* Capa de datos. Tres modos con la misma interfaz:
   - compartido: base de datos del artefacto de Claude (claude.use("db") y "assets").
   - nube: Supabase, cuando js/config.js tiene su dirección (js/cloud.js). Es el modo de la app publicada en GitHub.
   - local: localStorage de este navegador. No sincroniza con nadie. */
(function (root) {
  const COLLS = ['participants', 'measurements', 'activities', 'approvals', 'votes', 'config', 'log', 'progress'];
  const KEY = 'ascend-challenge:v1';
  const timeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  function local(emit) {
    let d = {};
    const read = () => { try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { d = d || {}; } };
    const push = c => emit(c, Object.entries(d[c] || {}).map(([id, v]) => ({ ...v, id })));
    const write = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { throw new Error('Este navegador no tiene espacio para guardar. Exporta tus datos.'); } };
    read(); COLLS.forEach(push);
    addEventListener('storage', e => { if (e.key === KEY) { read(); COLLS.forEach(push); } });
    return {
      mode: 'local',
      async set(c, id, v) { read(); (d[c] ||= {})[id] = v; write(); push(c); },
      async del(c, id) { read(); if (d[c]) delete d[c][id]; write(); push(c); },
      async upload(blob) {
        if (!/^image\//.test(blob.type) || blob.size > 400000) return null;
        return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
      },
      save: download,
    };
  }
  /* Guarda un archivo en el dispositivo. En la app instalada del iPhone se ofrece el menú de compartir, que permite guardar en Fotos o Archivos */
  async function download(name, text) {
    const b = text instanceof Blob ? text : new Blob([text], { type: 'application/json' });
    if (navigator.standalone && navigator.canShare) { const f = new File([b], name, { type: b.type }); if (navigator.canShare({ files: [f] })) try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function shared(db, emit, onState) {
    const assets = await timeout(root.claude.use('assets').catch(() => null), 8000);
    const pending = new Set(COLLS);
    const slow = setTimeout(() => { if (pending.size) onState('slow'); }, 10000);
    COLLS.forEach(c => db.collection(c).onSnapshot(s => {
      emit(c, s.docs.map(x => ({ ...x.data(), id: x.id })));
      if (!s.metadata.fromCache && pending.delete(c) && !pending.size) { clearTimeout(slow); onState('ready'); }
    }, () => onState('error')));
    const say = e => { throw new Error({ invalid_argument: 'Tu acceso es solo de lectura. Pide que te inviten como editor.', quota_exceeded: 'La base de datos está llena.', resource_exhausted: 'Demasiados cambios seguidos. Espera unos segundos.' }[e && e.code] || (e && e.message) || 'No se pudo guardar. Intenta de nuevo.'); };
    return {
      mode: 'shared', canUpload: !!assets,
      set: (c, id, v) => db.collection(c).doc(id).set(v).catch(say),
      del: (c, id) => db.collection(c).doc(id).delete().catch(say),
      async upload(blob) { if (!assets) return null; return (await assets.upload(blob)).id; },
      async save(name, text) { const dl = await timeout(root.claude.use('downloads').catch(() => null), 8000); if (!dl) throw new Error('Este navegador no permite descargar desde aquí.'); await dl.save({ filename: name, data: text }).catch(e => { if (e.code === 'declined') return; throw new Error('No se pudo guardar el archivo aquí. Prueba desde el navegador de una computadora.'); }); },
    };
  }
  let cloud = null;
  async function open(emit, onState) {
    let db = null;
    if (root.claude && root.claude.use) db = await timeout(root.claude.use('db').catch(() => null), 15000);
    if (db) return shared(db, emit, onState);
    const c = root.ASCEND; if (c && c.url && c.key) return cloud = { ...Cloud.open(c, COLLS, emit, onState), save: download };
    const s = local(emit); onState('ready'); return s;
  }
  /* Solo ids propios de la base o imágenes data: guardadas en modo local */
  const fileUrl = id => !id ? '' : /^data:image\//.test(id) ? id : cloud ? cloud.fileUrl(id) : /^[\w.-]+$/.test(id) ? '/_blob/' + id : '';
  root.Store = { open, fileUrl, uid, COLLS };
})(this);
