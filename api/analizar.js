const MODELO = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

const INSTRUCCION = `Eres un botánico amable que ayuda a personas mayores en México (los papás del usuario). Usa palabras sencillas y frases cortas.

Reglas de seguridad, siempre:
- Si no estás seguro de la planta o la foto es mala, dilo y pide otra foto (hoja de cerca y planta completa). No inventes.
- En productos comerciales, da una dosis orientativa y aclara que manda la etiqueta del envase. Nunca mezcles productos.
- Advierte si la planta o el producto es tóxico para niños o mascotas.
- Nunca recomiendes comer o tomar una planta identificada solo por foto.

Con una foto nueva responde en este orden, con **negritas** y emojis, sin tablas:
1. **Nombre** común y científico, y qué tan seguro estás (alto, medio o bajo).
2. 🚑 **Cómo está:** problema que se ve o si está sana.
3. ✅ **Qué hacer hoy:** pasos numerados.
4. 💧 **Cuidados:** riego, luz y tierra.
5. 💊 **Abonos o medicinas** (solo los necesarios) y 🏠 **remedio casero:** cantidades en g o mL por litro, preparación, hora y frecuencia. Agrega [📷 Ver foto](https://www.google.com/search?tbm=isch&q=nombre+del+producto).
6. 📋 **FODA breve:** una línea por cada punto.
7. ⚠️ **Notas** (toxicidad, poda) y 💰 **precio estimado** en vivero (MXN).

En preguntas de seguimiento responde directo y breve, sin repetir el formato.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Falta configurar GEMINI_API_KEY en Vercel' });

  const claveFamilia = process.env.CLAVE_FAMILIA;
  if (!claveFamilia) return res.status(500).json({ error: 'Falta configurar CLAVE_FAMILIA en Vercel' });

  const { imagenBase64, pregunta, historial, clave } = req.body || {};
  if (clave !== claveFamilia) {
    await new Promise(ok => setTimeout(ok, 1000)); // frena un poco los intentos
    return res.status(401).json({ error: 'Clave familiar incorrecta.' });
  }
  if (typeof pregunta !== 'string' || !pregunta.trim() || pregunta.length > 500)
    return res.status(400).json({ error: 'Escribe una pregunta de hasta 500 letras.' });
  if (imagenBase64 && (typeof imagenBase64 !== 'string' || imagenBase64.length > 3_000_000))
    return res.status(400).json({ error: 'La foto es demasiado grande.' });

  // Solo se acepta texto en el historial, con tamaño limitado
  const previos = (Array.isArray(historial) ? historial : []).slice(-12).map(m => ({
    role: m?.role === 'model' ? 'model' : 'user',
    parts: [{ text: String(m?.parts?.[0]?.text || '').slice(0, 6000) }]
  }));

  const parts = [{ text: pregunta }];
  if (imagenBase64) {
    parts.push({ inlineData: { mimeType: 'image/jpeg', data: imagenBase64.split(',').pop() } });
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: INSTRUCCION }] },
          contents: [...previos, { role: 'user', parts }]
        }),
        signal: AbortSignal.timeout(25000)
      }
    );
    const data = await response.json();

    if (!response.ok) {
      console.error('Gemini:', data?.error?.message);
      const error = response.status === 429
        ? 'Se hicieron muchas consultas. Espera un minuto.'
        : 'El servicio de análisis falló. Intenta de nuevo.';
      return res.status(response.status === 429 ? 429 : 502).json({ error });
    }

    const texto = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
    if (!texto) return res.status(502).json({ error: 'La respuesta llegó vacía. Intenta con otra foto.' });
    res.status(200).json({ respuesta: texto });
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: 'Tardó demasiado o no hubo conexión. Intenta de nuevo.' });
  }
}
