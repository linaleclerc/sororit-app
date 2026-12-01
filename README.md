# SororIT, la plateforme

Code de la vraie plateforme SororIT, hébergée sur Cloudflare Workers (les pages du site, le serveur et la base de données D1 au même endroit).

## Où en est le projet

**Étape 1 (terminée)** : création de compte (e-mail et mot de passe ou Google), confirmation de l'adresse e-mail, mot de passe oublié, dossier d'inscription avec présentation, domaines et vérification (lien LinkedIn ou pièce d'identité masquée et chiffrée), espace admin pour valider ou refuser les inscriptions.

**Étape 2 (terminée)** : application dans la mise en page de la maquette app-preview, avec profils (« Mon espace »), publications, réponses, soutiens et enregistrements (sans aucun compteur visible), fil « Pour toi » selon les domaines, « À la une », « Nouvelles voix », tendances par mots-clés, signalements et modération dans l'espace admin (retrait de contenu, suspension de compte).

**Étape 3 (terminée)** : opportunités (stages, alternances, emplois...) et événements, avec boutons pour en proposer, filtres par filière, contrat, mode, format, thématique et lieu, bouton « Je participe » (le nombre de participantes n'est visible que par l'organisatrice), signalement et modération. Ajouts : bouton « + Publier » dans Mon espace et Publications, onglet « Tendances » (sujets du moment), choix de la couleur de l'avatar.

**Étape 4 (terminée)** : messages privés dans Échanges (demande d'échange à accepter, 100 mots maximum par message, blocage, signalement, discussions masquables, pastille de nouveaux messages), téléchargement de ses données et suppression de son compte en libre-service.

**Facultatif ensuite** : connexion Google, nom de domaine sororit.fr, photos.

## Mettre à jour la base après une nouvelle étape

Chaque étape peut ajouter un fichier dans `migrations/`. Il faut l'exécuter une seule fois dans l'onglet *Console* de la base D1 sur Cloudflare (par exemple `0002_communaute.sql` pour l'étape 2, `0003_opportunites_evenements.sql` pour l'étape 3, `0004_echanges.sql` pour l'étape 4), dans l'ordre des numéros.

## Organisation du code

```
public/          pages du site (HTML, CSS, JavaScript du navigateur)
functions/api/   le serveur : chaque fichier gère une adresse /api/...
src/worker.js    point d'entrée : relie chaque adresse /api/... à son fichier
src/lib/         code partagé par le serveur (sécurité, e-mails, sessions...)
migrations/      création des tables de la base de données
wrangler.toml    configuration Cloudflare
```

## Mettre le site en ligne (une seule fois)

1. **Créer la base de données.** Dans le tableau de bord Cloudflare, *Stockage et bases de données*, puis *Base de données SQLite D1*, crée une base nommée `sororit` et copie son identifiant dans `wrangler.toml` (c'est déjà fait).
2. **Créer les tables.** Dans l'onglet *Console* de la base, exécute le contenu de `migrations/0001_comptes.sql` (sans les lignes de commentaire qui commencent par `--`).
3. **Créer le Worker.** Dans *Workers & Pages*, *Créer une application*, *Depuis le dépôt Git*, *Continuer avec GitHub*, choisis le dépôt `sororit-app`. Laisse la commande de build vide et la commande de déploiement `npx wrangler deploy`.
4. **Ajouter les secrets.** Dans le Worker, *Paramètres*, puis *Variables et secrets*, ajoute en type *Secret* :
   - `CLE_PIECES` : la clé qui chiffre les pièces d'identité. Pour la créer, ouvre la console de ton navigateur (F12) et tape `btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))`. Ne la partage avec personne.
   - `BREVO_API_KEY` : voir plus bas.
   - `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` : voir plus bas.
5. **Créer ton compte admin** : inscris-toi sur le site avec l'adresse indiquée dans `ADMIN_EMAIL` (dans `wrangler.toml`). Ce compte est validé automatiquement et a accès à l'espace admin.

Ensuite, chaque modification envoyée sur GitHub met le site à jour toute seule.

## Les e-mails (Brevo)

Crée un compte gratuit sur brevo.com, puis dans *Senders, Domains & Dedicated IPs*, ajoute et valide l'adresse `sororit.contact@gmail.com`. Dans *SMTP & API*, crée une clé API et mets-la dans le secret `BREVO_API_KEY`. Tant que le site n'a pas son propre nom de domaine, certains e-mails peuvent arriver dans les spams.

## La connexion Google

Dans console.cloud.google.com, crée un projet, configure l'*écran de consentement OAuth* (type externe, nom SororIT), puis dans *Identifiants*, crée un *ID client OAuth* de type *Application Web*. Dans *URI de redirection autorisés*, ajoute `https://sororit-app.TON-COMPTE.workers.dev/api/auth/google/retour`. Copie l'ID client et le code secret dans les secrets Cloudflare.

## Tester sur ton ordinateur

```
npm install
cp .dev.vars.exemple .dev.vars     (puis remplis CLE_PIECES)
npm run db:local
npm run dev
```

Le site tourne sur http://localhost:8788. Sans clé Brevo, les e-mails (avec leurs liens) s'affichent dans le terminal.

## Sécurité

Les mots de passe sont hachés (PBKDF2), les sessions sont dans un cookie protégé, les pièces d'identité sont chiffrées (AES-256) et supprimées dès la décision ou après 7 jours, et chaque consultation d'une pièce est enregistrée dans le journal admin. Ne mets **jamais** de clé ou de mot de passe dans le code ou sur GitHub : uniquement dans les secrets Cloudflare ou dans `.dev.vars` (ignoré par Git).

## Changer de base de données plus tard

Les tables n'utilisent que des types standards (TEXT, INTEGER, BLOB) et des dates au format ISO. Pour passer à PostgreSQL ou MySQL, il suffira d'exporter la base (`npx wrangler d1 export sororit --remote --output=sauvegarde.sql`) puis de l'importer dans la nouvelle base.
