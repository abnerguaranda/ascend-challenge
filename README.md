# ASCEND Challenge, Brasil 2027

App del reto: 75 puntos de composición corporal y 25 de deporte. HTML, CSS y JavaScript, sin compilación ni dependencias instaladas.

## Abrirla en tu computadora

    python3 -m http.server 8000

Luego entra a http://localhost:8000. Así funciona en **modo local**: los datos quedan solo en ese navegador.
Publicada como artefacto de Claude usa una base de datos compartida, y ahí se guardan mediciones, votos, fotos y archivos.

## Archivos

| Archivo | Qué hace |
|---|---|
| `js/rules.js` | Fórmulas, topes, repeticiones, podios, desempate y reglas por votar |
| `js/catalog.js` | Disciplinas, claves de equivalencia y puntos base |
| `js/store.js` | Guardado de datos. Para usar otra base se agrega un adaptador aquí |
| `js/importer.js` | Lectura de informes PDF o capturas |
| `js/charts.js` | Gráficas y figura corporal |
| `js/app.js` | Pantallas y formularios. Las fechas del reto están en `DEFAULTS` |
| `tests/rules.test.js` | Casos de prueba del reglamento: `node tests/rules.test.js` |

## Privacidad

Aquí va solo el código. No subas mediciones, fotos, PDF ni exportaciones: `.gitignore` bloquea los formatos usuales.
Elegir quién eres en la app no lleva contraseña. El acceso lo controla con quién se comparte el enlace.
