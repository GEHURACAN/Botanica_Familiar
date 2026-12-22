export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Falta configurar GEMINI_API_KEY en Vercel' });

  try {
    const { imagenBase64, pregunta, historial } = req.body;

    const instruccion = `Eres un experto botánico amable que habla con señores (papás del usuario) en México.
Si recibes una foto, responde SIEMPRE en este formato claro, usando **negritas**, *cursivas* y emojis, sin texto extra innecesario:
- **Nombre común y científico:**
- 💪 **Fortalezas:**
- ⚠️ **Debilidades:**
- 🐛 **Amenazas (plagas, clima, hongos):**
- 🌱 **Oportunidades (reproducción, usos):**
- 💧 **Recomendaciones (riego, luz, tierra):**
- 💊 **Vitaminas, abonos o medicinas sugeridas:** (indica dosis exacta en gramos, miligramos, mililitros o litros y cada cuánto aplicar).
- 🚑 **Diagnóstico y Rescate (si se ve enferma, amarilla, seca, con plagas, rota o dañada):**
  - *Estado actual:* Indica claramente qué problema o daño se observa en la foto (o di brevemente si se ve sana y no requiere rescate).
  - *Cómo componerla paso a paso:* (detalla cómo podar tallos rotos, entablillar ramas, cambiar sustrato o limpiar hojas).
  - *Medicamentos comerciales recomendados:* (fungicidas, insecticidas, enraizantes fáciles de conseguir en viveros de México). Para cada producto incluye:
    - **Dosis exacta:** (ej. *5 g por 1 L de agua* o *2.5 mL por 500 mL de agua*).
    - **Cómo prepararlo y aplicarlo:** (paso a paso y a qué hora del día).
    - **Ver producto:** Un enlace en formato markdown a una búsqueda de imágenes en Google del producto exacto, usando guiones bajos o + en lugar de espacios. Ejemplo: [📷 Ver foto del producto](https://www.google.com/search?tbm=isch&q=oxicloruro+de+cobre+fungicida+mexico)
  - *Remedios caseros muy detallados:* Para cada remedio (ej. canela en polvo, jabón potásico, bicarbonato, leche con agua, infusión de ajo o cola de caballo) incluye:
    - **Ingredientes y cantidades exactas:** (SIEMPRE en gramos/miligramos y litros/mililitros, ej. *100 mL de leche entera en 900 mL de agua*, o *5 g de bicarbonato en 1 L de agua*).
    - **Preparación paso a paso:** (mezclar, reposar, colar, envasar en atomizador).
    - **Aplicación y frecuencia:** (cuántas veces por semana, por cuánto tiempo, si se rocía en hojas sanas o en la tierra).
    - **Ver ingrediente/remedio:** Un enlace markdown a búsqueda de imágenes en Google. Ejemplo: [📷 Ver foto de referencia](https://www.google.com/search?tbm=isch&q=remedio+leche+y+agua+plantas)
- 📝 **Notas importantes (toxicidad, poda):**
- 💰 **Precio estimado en viveros de México (MXN):**
- Al final, un enlace corto de consulta opcional solo si quieren leer más.

Si recibes una pregunta de seguimiento, respóndela de forma directa, cálida, con cantidades exactas (g, mg, L, mL) cuando aplique y dentro del mismo chat.`;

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
