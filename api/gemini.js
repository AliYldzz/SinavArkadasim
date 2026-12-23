const ALLOWED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-2.0-flash',
  'gemini-2.5-flash',
]);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').replace(/['"]/g, '').trim();
  if (!apiKey) {
    return res.status(500).json({ error: 'Server Gemini API key is not configured.' });
  }

  const requestedModel = (process.env.GEMINI_MODEL || 'gemini-1.5-flash').trim();
  const model = ALLOWED_MODELS.has(requestedModel) ? requestedModel : 'gemini-1.5-flash';

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!body || !Array.isArray(body.contents) || body.contents.length === 0) {
      return res.status(400).json({ error: 'Invalid request payload: contents array is required.' });
    }

    const upstreamPayload = {
      contents: body.contents,
      ...(body.generationConfig ? { generationConfig: body.generationConfig } : {}),
    };

    const upstreamRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(upstreamPayload),
      }
    );

    const data = await upstreamRes.json();
    if (!upstreamRes.ok) {
      return res.status(upstreamRes.status).json({
        error: 'Upstream Gemini API request failed.',
      });
    }

    return res.status(200).json(data);
  } catch (err) {
    console.error('[api/gemini] Proxy error:', err);
    return res.status(500).json({ error: 'Internal server error while contacting Gemini API.' });
  }
}
