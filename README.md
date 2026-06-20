# Ashtech Pay Proxy

Petit relais entre BookInvest (hébergé sur InfinityFree) et l'API Ashtech Pay.

## Pourquoi ce proxy existe

InfinityFree bloque les requêtes cURL sortantes vers `ashtechpay.top` (confirmé
par diagnostic : timeout total, 0 octet reçu, alors que cURL fonctionne
normalement vers d'autres domaines). Ce proxy tourne sur un hébergeur qui
autorise les connexions sortantes (Koyeb), et BookInvest l'appelle lui à la
place d'appeler Ashtech Pay directement.

```
BookInvest (InfinityFree)  →  ce proxy (Koyeb)  →  ashtechpay.top
```

Le proxy ne stocke rien. Il transmet juste la requête telle quelle (avec ta
clé API Ashtech Pay envoyée par BookInvest) et renvoie la réponse telle quelle.

## Déploiement sur Koyeb

1. Crée un compte sur https://app.koyeb.com (gratuit)
2. Mets ce dossier dans un dépôt GitHub (ou utilise le déploiement Docker direct)
3. Dans Koyeb : "Create Service" → connecte ton dépôt GitHub (ou upload direct)
4. Dans les variables d'environnement du service, ajoute :
   - `PROXY_SHARED_SECRET` = une chaîne aléatoire longue que tu choisis
     (ex: générée avec `openssl rand -hex 32`). Cette même valeur devra être
     mise dans `config.php` côté BookInvest.
5. Déploie. Koyeb te donne une URL du type `https://ton-service.koyeb.app`

## Sécurité

Ce proxy exige un header `X-Proxy-Secret` correspondant à `PROXY_SHARED_SECRET`
sur chaque requête, sinon il répond 403. Ça empêche n'importe qui de découvrir
l'URL du proxy et de l'utiliser pour relayer ses propres appels à tes frais
(pas de coût direct ici, mais ça évite les abus et la confusion dans les logs).

Ta vraie clé API Ashtech Pay (`sk_live_...` ou `hp_live_...`) n'est jamais
stockée dans ce proxy — elle continue de vivre uniquement dans `config.php`
sur BookInvest, et est transmise de bout en bout via le header `Authorization`
à chaque requête.

## Limite à connaître

Le tier gratuit Koyeb met le service en veille après 1h sans trafic. Le premier
appel après une pause peut prendre quelques secondes de plus (cold start).
Pour un flux de dépôt occasionnel, c'est un compromis acceptable.
