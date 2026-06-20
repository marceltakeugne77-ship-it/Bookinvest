// server.js — Proxy minimal entre BookInvest (InfinityFree) et Ashtech Pay.
// Déployé sur Koyeb (ou Render) car InfinityFree bloque les appels sortants
// vers ashtechpay.top (probablement filtré par Cloudflare côté Ashtech Pay).
//
// Ce proxy ne fait QUE relayer : il ne stocke rien, ne lit aucune donnée
// utilisateur, et transmet uniquement ce qui lui est envoyé.

const express = require('express');
const app = express();

app.use(express.json());

const ASHTECHPAY_BASE_URL = 'https://ashtechpay.top';

// Clé secrète partagée entre BookInvest et ce proxy, pour empêcher
// n'importe qui d'utiliser ce proxy comme relais ouvert.
// Définie en variable d'environnement sur Koyeb (PROXY_SHARED_SECRET).
const PROXY_SHARED_SECRET = process.env.PROXY_SHARED_SECRET || '';

function checkProxySecret(req, res, next) {
  const provided = req.header('X-Proxy-Secret') || '';
  if (!PROXY_SHARED_SECRET || provided !== PROXY_SHARED_SECRET) {
    return res.status(403).json({ error: 'forbidden', message: 'Secret de proxy invalide.' });
  }
  next();
}

// Relaie une requête vers Ashtech Pay, en transmettant le header Authorization
// reçu de BookInvest (qui contient sa vraie clé sk_live_/hp_live_).
async function relay(req, res, method, path) {
  try {
    const authHeader = req.header('Authorization') || '';
    const response = await fetch(ASHTECHPAY_BASE_URL + path, {
      method,
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json',
      },
      body: method === 'GET' ? undefined : JSON.stringify(req.body || {}),
    });

    const text = await response.text();
    res.status(response.status);
    res.set('Content-Type', response.headers.get('content-type') || 'application/json');
    res.send(text);
  } catch (err) {
    res.status(502).json({
      error: 'proxy_error',
      message: 'Erreur lors du relais vers Ashtech Pay : ' + err.message,
    });
  }
}

// ── API Direct ────────────────────────────────────────────────
app.post('/v1/collect', checkProxySecret, (req, res) => relay(req, res, 'POST', '/v1/collect'));
app.get('/v1/countries', checkProxySecret, (req, res) => relay(req, res, 'GET', '/v1/countries'));
app.get('/v1/fees', checkProxySecret, (req, res) => relay(req, res, 'GET', '/v1/fees'));
app.get('/v1/transaction/:id', checkProxySecret, (req, res) =>
  relay(req, res, 'GET', '/v1/transaction/' + encodeURIComponent(req.params.id))
);

// ── Hosted Payment Page ──────────────────────────────────────
app.post('/api/v1/hosted-payment/create', checkProxySecret, (req, res) =>
  relay(req, res, 'POST', '/api/v1/hosted-payment/create')
);
app.get('/api/v1/hosted-payment/:id', checkProxySecret, (req, res) =>
  relay(req, res, 'GET', '/api/v1/hosted-payment/' + encodeURIComponent(req.params.id))
);

// Health check (utile pour Koyeb + pour réveiller le service en pingant)
app.get('/', (req, res) => res.json({ status: 'ok', service: 'ashtechpay-proxy' }));

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => console.log(`Proxy en écoute sur le port ${PORT}`));
