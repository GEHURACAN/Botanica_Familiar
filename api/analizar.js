<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Botánica Familiar</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🌿</text></svg>">
<link rel="manifest" href="/manifest.json">
<meta name="theme-color" content="#2e7d32">
<style>
  :root { --verde:#2e7d32; --suave:#e8f5e9; --borde:#b9d9bc; --fondo:#f3f7f2; --texto:#1b2e1d; }
  * { box-sizing:border-box; margin:0; padding:0; font-family:system-ui,sans-serif; }
  body { background:var(--fondo); color:var(--texto); display:flex; flex-direction:column; height:100dvh; overflow:hidden; }
  header { background:var(--verde); color:#fff; padding:14px 16px; display:flex; justify-content:space-between; align-items:center; }
  h1 { font-size:1.25rem; }
  button, .btn { border:1px solid var(--borde); background:var(--suave); color:var(--verde); border-radius:12px; padding:10px 14px; min-height:46px; font-size:1rem; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; }
  button:disabled, .ocupado .btn { opacity:.5; pointer-events:none; }
  :focus-visible, .btn:focus-within { outline:3px solid #f9a825; }
  #chat { flex:1; overflow-y:auto; padding:14px; display:flex; flex-direction:column; gap:12px; }
  .msg { max-width:92%; padding:12px 14px; border-radius:16px; line-height:1.5; font-size:1.08rem; white-space:pre-wrap; overflow-wrap:anywhere; flex-shrink:0; }
  .user { align-self:flex-end; background:var(--verde); color:#fff; }
  .bot { align-self:flex-start; background:#fff; border:1px solid #d7e5d8; }
  .msg img { width:100%; max-width:240px; border-radius:10px; display:block; margin-bottom:6px; }
  .msg a { color:var(--verde); font-weight:700; }
  .msg button { display:flex; margin-top:10px; }
  footer { background:#fff; padding:10px; border-top:1px solid #dce6dd; display:flex; flex-wrap:wrap; gap:8px; }
  .fotos { display:flex; gap:8px; width:100%; }
  .fotos .btn { flex:1; justify-content:center; }
  #texto { flex:1; min-width:0; border:1px solid #cdd8ce; border-radius:12px; padding:10px 12px; font-size:1.05rem; }
  input[type=file] { position:absolute; opacity:0; width:1px; height:1px; }
</style>
</head>
<body>
<header>
  <h1>🌿 Botánica Familiar</h1>
  <button id="nuevo">Nueva planta</button>
</header>
<main id="chat" aria-live="polite"></main>
<footer>
  <div class="fotos">
    <label class="btn">📷 Tomar foto<input type="file" accept="image/*" capture="environment"></label>
    <label class="btn">🖼️ Galería<input type="file" accept="image/*"></label>
  </div>
  <input type="text" id="texto" maxlength="500" placeholder="Pregunta sobre la planta...">
  <button id="enviar">Enviar</button>
</footer>
<script>
const $ = id => document.getElementById(id);
const chat = $('chat'), texto = $('texto');
let historial = leer('plantas_historial', []);
let foto = leer('plantas_foto', null);
let ocupado = false;

function leer(k, def) { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } }
function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }

const escapar = t => t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const formatear = t => escapar(t)
  .replace(/^(\s*)[*-] /gm, '$1• ')
  .replace(/^#+\s*(.*)$/gm, '<strong>$1</strong>')
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
  .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

function burbuja(tipo, t, img) {
  const div = document.createElement('div');
  div.className = 'msg ' + tipo;
  if (img) div.appendChild(Object.assign(new Image(), { src: img, alt: 'Foto de la planta' }));
  const span = document.createElement('span');
  span.innerHTML = tipo === 'bot' ? formatear(t) : escapar(t);
  div.appendChild(span);
  if (tipo === 'bot' && 'speechSynthesis' in window) {
    const b = document.createElement('button');
    b.textContent = '🔊 Escuchar';
    b.onclick = () => {
      if (speechSynthesis.speaking) return speechSynthesis.cancel();
      const voz = new SpeechSynthesisUtterance(span.textContent.replace(/\p{Extended_Pictographic}/gu, ''));
      voz.lang = 'es-MX';
      speechSynthesis.speak(voz);
    };
    div.appendChild(b);
  }
  chat.appendChild(div);
  // En respuestas largas se muestra el inicio, no el final
  chat.scrollTop = tipo === 'bot' ? div.offsetTop - chat.offsetTop - 10 : chat.scrollHeight;
  return div;
}

function bloquear(si) {
  ocupado = si;
  document.body.classList.toggle('ocupado', si);
  document.querySelectorAll('footer input, #enviar, #nuevo').forEach(e => e.disabled = si);
}

async function consultar(pregunta) {
  bloquear(true);
  const espera = burbuja('user', '⏳ Revisando tu planta...');
  try {
    const res = await fetch('/api/analizar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pregunta, imagenBase64: foto, historial })
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.error || 'El servidor falló.');
    burbuja('bot', data.respuesta);
    historial = [...historial,
      { role: 'user', parts: [{ text: pregunta }] },
      { role: 'model', parts: [{ text: data.respuesta }] }].slice(-12);
    guardar('plantas_historial', historial);
  } catch (e) {
    const error = burbuja('bot', '⚠️ No se pudo consultar. ' + (navigator.onLine ? e.message : 'No hay internet.'));
    const b = document.createElement('button');
    b.textContent = 'Reintentar';
    b.onclick = () => { if (!ocupado) { error.remove(); consultar(pregunta); } };
    error.appendChild(b);
  } finally {
    espera.remove();
    bloquear(false);
  }
}

async function comprimir(file) {
  const img = await createImageBitmap(file);
  const escala = Math.min(1, 1024 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = img.width * escala;
  c.height = img.height * escala;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.75);
}

document.querySelectorAll('input[type=file]').forEach(input => input.onchange = async () => {
  const file = input.files[0];
  input.value = '';
  if (!file || ocupado) return;
  try { foto = await comprimir(file); }
  catch { return burbuja('bot', '⚠️ No pude abrir esa foto. Intenta con otra.'); }
  limpiar(false);
  guardar('plantas_foto', foto);
  burbuja('user', 'Analiza esta planta', foto);
  consultar('Analiza esta planta.');
});

function enviar() {
  const t = texto.value.trim();
  if (!t || ocupado) return;
  texto.value = '';
  burbuja('user', t);
  consultar(t);
}
$('enviar').onclick = enviar;
texto.onkeydown = e => { if (e.key === 'Enter') enviar(); };

function inicio() {
  chat.innerHTML = '';
  if (!historial.length) return burbuja('bot', '¡Hola! Toma una foto de tu planta y te digo cómo se llama, cómo cuidarla y cómo rescatarla si está enferma.');
  historial.forEach((m, i) => burbuja(m.role === 'user' ? 'user' : 'bot', m.parts[0].text, i === 0 ? foto : null));
}

// Cada foto empieza un chat nuevo para no mezclar plantas
function limpiar(borrarFoto = true) {
  window.speechSynthesis?.cancel();
  historial = [];
  if (borrarFoto) foto = null;
  try { localStorage.removeItem('plantas_historial'); localStorage.removeItem('plantas_foto'); } catch {}
  if (borrarFoto) inicio(); else chat.innerHTML = '';
}
$('nuevo').onclick = () => { if (confirm('¿Borrar esta conversación?')) limpiar(); };

inicio();
</script>
</body>
</html>
