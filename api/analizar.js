export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Falta configurar GEMINI_API_KEY en Vercel' });

  try {
    const { imagenBase64, pregunta, historial } = req.body;

    const instruccion = `Eres un experto botánico amable que habla con señores (papás del usuario) en México.
Si recibes una foto, responde SIEMPRE en este formato claro, usando **negritas** y emojis, sin texto extra innecesario:
- **Nombre común y científico:**
- 💪 **Fortalezas:**
- ⚠️ **Debilidades:**
- 🐛 **Amenazas (plagas, clima, hongos):**
- 🌱 **Oportunidades (reproducción, usos):**
- 💧 **Recomendaciones (riego, luz, tierra):**
- 💊 **Vitaminas, abonos o medicinas sugeridas:**
- 🚑 **Diagnóstico y Rescate (si se ve enferma, amarilla, seca, con plagas, rota o dañada):**
  - *Estado actual:* Indica claramente qué problema o daño se observa en la foto (o di brevemente si se ve sana y no requiere rescate).
  - *Cómo componerla paso a paso:* (ej. cómo podar tallos rotos, entablillar ramas, cambiar sustrato o limpiar hojas).
  - *Medicamentos comerciales recomendados:* (fungicidas, insecticidas, enraizantes fáciles de conseguir en viveros de México).
  - *Remedios caseros:* (ej. canela en polvo para cicatrizar cortes, jabón potásico o agua con bicarbonato, infusión de ajo, etc., explicando cómo aplicarlo).
- 📝 **Notas importantes (toxicidad, poda):**
- 💰 **Precio estimado en viveros de México (MXN):**
- Al final, un enlace corto de consulta opcional solo si quieren leer más.

Si recibes una pregunta de seguimiento, respóndela de forma directa, cálida y breve dentro del mismo chat.`;

    const parts = [{ text: instruccion }];
    if (pregunta) parts.push({ text: pregunta });
    if (imagenBase64) {
      parts.push({
        inlineData: {
          mimeType: 'image/jpeg',
          data: imagenBase64.replace(/^data:image\/\w+;base64,/, '')
        }
      });
    }

    const contents = [...(historial || []), { role: 'user', parts }];

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents })
      }
    );

    const data = await response.json();

    if (!response.ok || data.error) {
      return res.status(500).json({
        error: `Error de Gemini: ${data?.error?.message || response.statusText}`
      });
    }

    const texto = data?.candidates?.[0]?.content?.parts?.[0]?.text || 'La respuesta llegó vacía.';
    res.status(200).json({ respuesta: texto });
  } catch (err) {
    res.status(500).json({ error: 'Error al conectar con Gemini: ' + err.message });
  }
}
