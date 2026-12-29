// Se usa una sola vez: crea la cuenta del grupo con la clave que la persona escribe en la app.
// Pide un código de un solo uso (aquí solo está su huella) y se cierra cuando la cuenta ya existe.
const MAIL = 'abnerguaranda@users.noreply.github.com';
const CODE = '4822ed43b626f44d53aef7eba90cc03ee8ff75064cd536fab4cc590d7e621a1a';
const HEAD = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS', 'content-type': 'application/json' };
const say = (status: number, message: string) => new Response(JSON.stringify({ message }), { status, headers: HEAD });
const sha = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: HEAD });
  if (req.method !== 'POST') return say(405, 'Método no permitido.');
  const b = await req.json().catch(() => null);
  if (typeof b?.code !== 'string' || await sha(b.code) !== CODE) return say(403, 'Este enlace no es válido.');
  if (typeof b.key !== 'string' || b.key.trim() !== b.key || b.key.length < 10 || b.key.length > 72) return say(400, 'La clave debe tener entre 10 y 72 caracteres, sin espacios al inicio ni al final.');
  const secret = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const head: Record<string, string> = { apikey: secret, 'content-type': 'application/json' };
  if (!secret.startsWith('sb_')) head.authorization = 'Bearer ' + secret;
  const r = await fetch(Deno.env.get('SUPABASE_URL') + '/auth/v1/admin/users', { method: 'POST', headers: head, body: JSON.stringify({ email: MAIL, password: b.key, email_confirm: true }) });
  if (r.ok) return say(200, 'Clave creada.');
  const e = await r.json().catch(() => ({}));
  if (e.error_code === 'email_exists' || e.code === 'email_exists') return say(409, 'La clave del grupo ya fue creada. Entra con ella.');
  console.error('crear-clave', r.status, e.error_code || e.code);
  return say(502, e.error_code === 'weak_password' ? 'Esa clave es muy fácil. Prueba una más larga.' : 'No se pudo crear la clave. Intenta de nuevo.');
});
