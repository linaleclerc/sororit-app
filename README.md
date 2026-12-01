# SororIT, la plateforme

Code de la vraie plateforme SororIT, hébergée sur Cloudflare (Pages pour le site, Functions pour le serveur, D1 pour la base de données).

## Où en est le projet

**Étape 1 (terminée)** : création de compte (e-mail et mot de passe ou Google), confirmation de l'adresse e-mail, mot de passe oublié, dossier d'inscription avec présentation, domaines et vérification (lien LinkedIn ou pièce d'identité masquée et chiffrée), espace admin pour valider ou refuser les inscriptions.

**À venir** : étape 2 (profils, publications, commentaires, signalements, fil « Pour toi »), étape 3 (À la une, Nouvelles voix, tendances, opportunités, événements), étape 4 (messages privés).

## Organisation du code

```
public/          pages du site (HTML, CSS, JavaScript du navigateur)
functions/api/   le serveur : chaque fichier est une adresse /api/...
src/lib/         code partagé par le serveur (sécurité, e-mails, sessions...)
migrations/      création des tables de la base de données
wrangler.toml    configuration Cloudflare
```

## Mettre le site en ligne (une seule fois)

1. **Créer la base de données.** Dans le tableau de bord Cloudflare, va dans *Storage & Databases*, puis *D1 SQL Database*, et crée une base nommée `sororit`. Copie son identifiant (Database ID) et remplace `A-REMPLACER-PAR-L-ID-DE-TA-BASE-D1` dans `wrangler.toml`.
2. **Créer les tables.** Ouvre la base, onglet *Console*, colle tout le contenu de `migrations/0001_comptes.sql` et exécute-le.
3. **Créer le site.** Va dans *Workers & Pages*, *Create*, onglet *Pages*, puis *Connect to Git*, et choisis le dépôt `sororit-app`. Dans les réglages de build, laisse la commande de build vide et indique `public` comme dossier de sortie.
4. **Ajouter les secrets.** Dans le projet Pages, *Settings*, puis *Variables and Secrets*, ajoute en type *Secret* :
   - `CLE_PIECES` : la clé qui chiffre les pièces d'identité. Pour la créer, ouvre la console de ton navigateur (F12) et tape `btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))`. Ne la partage avec personne.
   - `BREVO_API_KEY` : voir plus bas.
   - `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` : voir plus bas.
5. **Redéployer** (onglet *Deployments*, *Retry deployment*) pour que les secrets soient pris en compte.
6. **Créer ton compte admin** : inscris-toi sur le site avec l'adresse indiquée dans `ADMIN_EMAIL` (dans `wrangler.toml`). Ce compte est validé automatiquement et a accès à l'espace admin.

Ensuite, chaque modification envoyée sur GitHub met le site à jour toute seule.

## Les e-mails (Brevo)

Crée un compte gratuit sur brevo.com, puis dans *Senders, Domains & Dedicated IPs*, ajoute et valide l'adresse `sororit.contact@gmail.com`. Dans *SMTP & API*, crée une clé API et mets-la dans le secret `BREVO_API_KEY`. Tant que le site n'a pas son propre nom de domaine, certains e-mails peuvent arriver dans les spams.

## La connexion Google

Dans console.cloud.google.com, crée un projet, configure l'*écran de consentement OAuth* (type externe, nom SororIT), puis dans *Identifiants*, crée un *ID client OAuth* de type *Application Web*. Dans *URI de redirection autorisés*, ajoute `https://TON-PROJET.pages.dev/api/auth/google/retour`. Copie l'ID client et le code secret dans les secrets Cloudflare.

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
