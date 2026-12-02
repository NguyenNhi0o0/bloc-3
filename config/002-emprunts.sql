ALTER TABLE utilisateurs ADD CONSTRAINT uq_utilisateurs_email UNIQUE (email);

CREATE TABLE emprunts (
    id_emprunt INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    id_utilisateur INT NOT NULL,
    id_livre INT NOT NULL,
    date_emprunt DATE NOT NULL,
    date_retour_prevue DATE NOT NULL,
    date_retour_effective DATE NULL,
    livre_actif INT GENERATED ALWAYS AS (CASE WHEN date_retour_effective IS NULL THEN id_livre END) STORED,
    CONSTRAINT uq_emprunt_actif UNIQUE (livre_actif),
    CONSTRAINT fk_emprunt_utilisateur FOREIGN KEY (id_utilisateur) REFERENCES utilisateurs(id),
    CONSTRAINT fk_emprunt_livre FOREIGN KEY (id_livre) REFERENCES livres(id),
    CONSTRAINT ck_emprunt_echeance CHECK (DATEDIFF(date_retour_prevue, date_emprunt) BETWEEN 0 AND 30),
    CONSTRAINT ck_emprunt_retour CHECK (date_retour_effective IS NULL OR date_retour_effective >= date_emprunt),
    INDEX ix_emprunt_historique (id_utilisateur, date_emprunt, id_emprunt),
    INDEX ix_emprunt_livre (id_livre)
) ENGINE=InnoDB;
