// Informa o dominio de PRODUCAO real deste projeto na Vercel.
// O painel pode estar aberto num dominio de preview (negrets-indoor-xxxx-...),
// e os links das TVs precisam apontar para o dominio de producao.
// A Vercel fornece VERCEL_PROJECT_PRODUCTION_URL automaticamente no runtime
// das funcoes (sem configuracao). Funcao serverless, sem dependencias.

function normalize(u) {
  let s = String(u || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  return s.replace(/\/+$/, '');
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }

  const prod =
    normalize(process.env.VERCEL_PROJECT_PRODUCTION_URL) ||
    normalize(process.env.VERCEL_URL) ||
    '';

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ publicUrl: prod });
}
