CREATE TABLE connexions (id TEXT PRIMARY KEY, cle_paire TEXT NOT NULL UNIQUE, demandeuse_id TEXT NOT NULL REFERENCES utilisatrices(id) ON DELETE CASCADE, destinataire_id TEXT NOT NULL REFERENCES utilisatrices(id) ON DELETE CASCADE, statut TEXT NOT NULL DEFAULT 'attente' CHECK (statut IN ('attente', 'acceptee', 'refusee')), cree_le TEXT NOT NULL, accepte_le TEXT);
CREATE INDEX idx_connexions_demandeuse ON connexions(demandeuse_id, statut);
CREATE INDEX idx_connexions_destinataire ON connexions(destinataire_id, statut);
