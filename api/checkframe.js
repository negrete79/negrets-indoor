// Verifica se um site permite incorporacao em iframe (X-Frame-Options / CSP).
// Usada pelo botao "Testar link" do editor e pela cena Site na TV.
// Funcao serverless da Vercel, sem dependencias.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// Formato ESM: o package.json do projeto usa "type": "module", entao a funcao
// precisa de export default (module.exports nao exporta nada nesse caso).
export default async function handler(req, res) {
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
      headers: { 'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml,*/*' }
    });
    const xfo = (r.headers.get('x-frame-options') || '').toLowerCase();
    const csp = (r.headers.get('content-security-policy') || '').toLowerCase();

    let blocked = false;
    let reason = '';
    if (xfo.indexOf('deny') >= 0) { blocked = true; reason = 'X-Frame-Options: DENY'; }
    else if (xfo.indexOf('sameorigin') >= 0) { blocked = true; reason = 'X-Frame-Options: SAMEORIGIN'; }
    if (!blocked && csp.indexOf('frame-ancestors') >= 0) {
      const fa = csp.split('frame-ancestors')[1].split(';')[0];
      if (fa.indexOf('*') < 0 && fa.indexOf('http') < 0) {
        if (fa.indexOf("'none'") >= 0) { blocked = true; reason = 'CSP: frame-ancestors none'; }
        else if (fa.indexOf("'self'") >= 0) { blocked = true; reason = 'CSP: frame-ancestors self'; }
        else { blocked = true; reason = 'CSP: frame-ancestors restrito'; }
      }
    }

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    res.status(200).json({ ok: true, status: r.status, embeddable: !blocked, blocked: blocked, reason: reason });
  } catch (e) {
    res.status(200).json({ ok: false, embeddable: false, blocked: true, reason: 'site inacessivel pelo servidor' });
  } finally {
    clearTimeout(timer);
  }
}
