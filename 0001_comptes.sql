-- SororIT, étape 1 : comptes, vérification et administration
-- SQL volontairement standard (types TEXT / INTEGER / BLOB, dates ISO 8601 en UTC)
-- pour pouvoir migrer plus tard vers PostgreSQL ou MySQL sans difficulté.

CREATE TABLE utilisatrices (
  id                  TEXT PRIMARY KEY,
  email               TEXT NOT NULL UNIQUE,
  prenom              TEXT NOT NULL,
  mot_de_passe        TEXT,                 -- NULL si le compte n'utilise que Google
  google_id           TEXT UNIQUE,
  date_naissance      TEXT,                 -- AAAA-MM-JJ
  email_verifie       INTEGER NOT NULL DEFAULT 0,
  role                TEXT NOT NULL DEFAULT 'membre',   -- membre | admin
  statut              TEXT NOT NULL DEFAULT 'dossier_a_completer',
                      -- dossier_a_completer | en_attente | validee | refusee | suspendue
  charte_acceptee_le  TEXT,
  cree_le             TEXT NOT NULL,
  maj_le              TEXT NOT NULL
);

CREATE TABLE dossiers (
  utilisatrice_id  TEXT PRIMARY KEY REFERENCES utilisatrices(id) ON DELETE CASCADE,
  presentation     TEXT NOT NULL,
  ville            TEXT,
  type_preuve      TEXT NOT NULL,          -- linkedin | piece
  linkedin         TEXT,
  soumis_le        TEXT NOT NULL,
  decide_le        TEXT,
  decide_par       TEXT REFERENCES utilisatrices(id),
  motif_refus      TEXT
);

CREATE TABLE domaines_utilisatrice (
  utilisatrice_id  TEXT NOT NULL REFERENCES utilisatrices(id) ON DELETE CASCADE,
  domaine          TEXT NOT NULL,
  PRIMARY KEY (utilisatrice_id, domaine)
);

-- Pièces d'identité : chiffrées (AES-GCM), supprimées dès la décision ou après 7 jours.
CREATE TABLE pieces_identite (
  utilisatrice_id  TEXT PRIMARY KEY REFERENCES utilisatrices(id) ON DELETE CASCADE,
  type_mime        TEXT NOT NULL,
  iv               BLOB NOT NULL,
  contenu          BLOB NOT NULL,
  cree_le          TEXT NOT NULL
);

CREATE TABLE sessions (
  jeton_hash       TEXT PRIMARY KEY,
  utilisatrice_id  TEXT NOT NULL REFERENCES utilisatrices(id) ON DELETE CASCADE,
  expire_le        TEXT NOT NULL,
  cree_le          TEXT NOT NULL
);
CREATE INDEX idx_sessions_utilisatrice ON sessions(utilisatrice_id);

-- Jetons à usage unique : vérification d'e-mail, mot de passe oublié.
CREATE TABLE jetons (
  jeton_hash       TEXT PRIMARY KEY,
  utilisatrice_id  TEXT NOT NULL REFERENCES utilisatrices(id) ON DELETE CASCADE,
  type             TEXT NOT NULL,          -- verification_email | reinitialisation
  expire_le        TEXT NOT NULL
);

-- Limitation des tentatives (connexion, inscription, envois d'e-mails).
CREATE TABLE tentatives (
  cle      TEXT PRIMARY KEY,
  compte   INTEGER NOT NULL,
  debut    TEXT NOT NULL
);

-- Journal des actions de l'admin (validation, refus...).
CREATE TABLE journal_admin (
  id         TEXT PRIMARY KEY,
  admin_id   TEXT NOT NULL,
  action     TEXT NOT NULL,
  cible_id   TEXT,
  details    TEXT,
  le         TEXT NOT NULL
);
