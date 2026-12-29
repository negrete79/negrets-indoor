// Proxy proprio de RSS (funcao serverless da Vercel, sem dependencias).
// Recebe ?url=, busca o feed no servidor com User-Agent de navegador e
// devolve o XML com CORS liberado e cache de 5 minutos na edge.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }

  const url = String((req.query && req.query.url) || '');
  if (!/^https?:\/\//i.test(url)) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(400).json({ error: 'Parametro url invalido (precisa comecar com http:// ou https://)' });
    return;
  }

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(url, {
      signal: ctl.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': UA,
        'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*'
      }
    });
    const body = await r.text();
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    res.status(r.status).send(body);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: 'Feed inacessivel pelo proxy', detail: String((e && e.message) || e) });
  } finally {
    clearTimeout(timer);
  }
};
