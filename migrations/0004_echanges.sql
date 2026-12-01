CREATE TABLE conversations (id TEXT PRIMARY KEY, cle_paire TEXT NOT NULL UNIQUE, demandeuse_id TEXT NOT NULL REFERENCES utilisatrices(id) ON DELETE CASCADE, destinataire_id TEXT NOT NULL REFERENCES utilisatrices(id) ON DELETE CASCADE, statut TEXT NOT NULL DEFAULT 'en_attente', cree_le TEXT NOT NULL, maj_le TEXT NOT NULL);
CREATE INDEX idx_conversations_demandeuse ON conversations(demandeuse_id);
CREATE INDEX idx_conversations_destinataire ON conversations(destinataire_id);
CREATE TABLE messages (id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, auteur_id TEXT NOT NULL REFERENCES utilisatrices(id) ON DELETE CASCADE, contenu TEXT NOT NULL, cree_le TEXT NOT NULL);
CREATE INDEX idx_messages_conversation ON messages(conversation_id, cree_le);
CREATE TABLE lectures (conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, utilisatrice_id TEXT NOT NULL REFERENCES utilisatrices(id) ON DELETE CASCADE, lu_le TEXT NOT NULL, masquee INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (conversation_id, utilisatrice_id));
CREATE TABLE blocages (bloqueuse_id TEXT NOT NULL REFERENCES utilisatrices(id) ON DELETE CASCADE, bloquee_id TEXT NOT NULL REFERENCES utilisatrices(id) ON DELETE CASCADE, cree_le TEXT NOT NULL, PRIMARY KEY (bloqueuse_id, bloquee_id));
