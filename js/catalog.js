/* Catálogo de actividades: disciplina, modalidad, clave de equivalencia y puntos base (doc 03 y 04). */
(function (root) {
  const C = 'competicion', X = 'expedicion';
  const LEVELS = { 2: ['Básico', '🟢'], 3: ['Intermedio', '🟡'], 5: ['Avanzado', '🔴'], 10: ['Extremo', '⚫'], 15: ['Élite', '🟣'] };
  const D = [
    ['Running urbano', C, [['5K (3 a menos de 10 km)', 'RUN_3_LT10', 2], ['10K a 15K (hasta antes de media maratón)', 'RUN_10_LT21', 3], ['Media maratón', 'RUN_HALF', 5], ['Maratón (y ultra menor a 50 km)', 'RUN_MARATHON', 10], ['Ultra de 50 km o más', 'RUN_ULTRA50', 15]]],
    ['Trail running', C, [['3 a 5 km', 'TRAIL_3_5', 2], ['Más de 5 a 10 km', 'TRAIL_GT5_10', 3], ['Más de 10 km, no ultra', 'TRAIL_GT10', 5], ['Ultratrail aprobado', 'TRAIL_ULTRA', 10]]],
    ['HYROX', C, [['Relay', 'HYROX_RELAY', 2], ['Doubles Open', 'HYROX_DOUBLES_OPEN', 3], ['Doubles Pro', 'HYROX_DOUBLES_PRO', 5], ['Singles Open', 'HYROX_SINGLE_OPEN', 5], ['Singles Pro', 'HYROX_SINGLE_PRO', 5]]],
    ['Triatlón', C, [['Supersprint', 'TRI_SUPERSPRINT', 2], ['Sprint', 'TRI_SPRINT', 3], ['Olímpico', 'TRI_OLIMPICO', 5], ['70.3 o media distancia', 'TRI_703', 10], ['Ironman o larga distancia', 'TRI_IRONMAN', 15]]],
    ['Duatlón', C, [['Corto', 'DUA_CORTO', 2], ['Estándar', 'DUA_ESTANDAR', 3], ['Largo', 'DUA_LARGO', 5]], 'Informativo: las distancias de cada nivel se definen si alguien va a competir.'],
    ['Acuatlón', C, [['Corto', 'ACUA_CORTO', 2], ['Estándar', 'ACUA_ESTANDAR', 3], ['Largo', 'ACUA_LARGO', 5]], 'Informativo: las distancias de cada nivel se definen si alguien va a competir.'],
    ['Natación en piscina', C, [['Hasta 200 m', 'NAT_LE200', 2], ['Más de 200 a 800 m', 'NAT_GT200_800', 3], ['Más de 800 m', 'NAT_GT800', 5]]],
    ['Natación en aguas abiertas', C, [['Hasta 500 m', 'AA_LE500', 2], ['Más de 500 m a menos de 3 km', 'AA_GT500_LT3K', 3], ['3 km o más', 'AA_GE3K', 5]]],
    ['Ciclismo de ruta', C, [['Hasta 30 km', 'CIC_LE30', 2], ['Más de 30 a 80 km', 'CIC_GT30_80', 3], ['Más de 80 a menos de 200 km', 'CIC_GT80_LT200', 5], ['200 km o más', 'CIC_GE200', 10]]],
    ['CrossFit', C, [['Principiante / Scaled', 'CF_SCALED', 2], ['Intermedio', 'CF_INTERMEDIO', 3], ['RX / Élite', 'CF_RX', 5]]],
    ['Jiu-jitsu y artes marciales', C, [['Combate individual o torneo muy corto', 'JIU_COMBATE', 2, 1], ['Torneo principiante o intermedio', 'JIU_TORNEO_INTERMEDIO', 3, 1], ['Torneo largo o categoría avanzada', 'JIU_TORNEO_AVANZADO', 5, 1]]],
    ['Deportes colectivos', C, [['Partido oficial o torneo corto', 'COL_CORTO', 2, 1], ['Torneo intermedio', 'COL_INTERMEDIO', 3, 1], ['Campeonato largo o avanzado', 'COL_AVANZADO', 5, 1]]],
    ['Deportes de raqueta', C, [['Partido oficial o torneo corto', 'RAQ_CORTO', 2, 1], ['Torneo intermedio', 'RAQ_INTERMEDIO', 3, 1], ['Campeonato largo o avanzado', 'RAQ_AVANZADO', 5, 1]]],
    ['Montañismo y trekking', X, [['Trekking y media montaña (Cerro Puñay)', 'MON_TREKKING', 2], ['Cumbre de iniciación (Carihuairazo)', 'MON_CUMBRE_INICIAL', 3], ['Cumbre avanzada (Illinizas, Cotopaxi)', 'MON_CUMBRE_AVANZADA', 5], ['Cumbre extrema (Chimborazo)', 'MON_CUMBRE_EXTREMA', 10]], 'Los destinos son referencia. La ruta y las condiciones se aprueban caso por caso.'],
    ['Apnea en aguas abiertas', X, [['Básica o intermedia (Salango, Isla de la Plata)', 'APNEA_2', 2], ['Intermedia o avanzada (Galápagos)', 'APNEA_3', 3]], 'Siempre con instructor u operador y acompañamiento. Nunca apnea en solitario.'],
  ];
  const items = D.flatMap(([discipline, type, mods, note]) => mods.map(([modality, key, base, t]) => ({ discipline, type, modality, key, base, format: t ? 'torneo' : 'directo', note: note || '' })));
  const api = { LEVELS, items, disciplines: D.map(d => ({ name: d[0], type: d[1], note: d[3] || '' })), byKey: k => items.find(i => i.key === k) };
  if (typeof module !== 'undefined') module.exports = api; else root.Catalog = api;
})(this);
