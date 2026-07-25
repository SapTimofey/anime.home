-- 014_create_localization_tables.sql
-- Creates localization dictionaries for genres, themes, and voice actings.

START TRANSACTION;

CREATE TABLE IF NOT EXISTS genres_localization (
    id INT AUTO_INCREMENT PRIMARY KEY,
    genre_id INT NOT NULL,
    local VARCHAR(16) NOT NULL,
    name VARCHAR(255) NOT NULL,
    UNIQUE KEY uq_genres_localization_genre_local (genre_id, local),
    INDEX idx_genres_localization_local (local),
    CONSTRAINT fk_genres_localization_genre
        FOREIGN KEY (genre_id) REFERENCES genres(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS themes_localization (
    id INT AUTO_INCREMENT PRIMARY KEY,
    theme_id INT NOT NULL,
    local VARCHAR(16) NOT NULL,
    name VARCHAR(255) NOT NULL,
    UNIQUE KEY uq_themes_localization_theme_local (theme_id, local),
    INDEX idx_themes_localization_local (local),
    CONSTRAINT fk_themes_localization_theme
        FOREIGN KEY (theme_id) REFERENCES themes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS voice_actings_localization (
    id INT AUTO_INCREMENT PRIMARY KEY,
    voice_acting_id INT NOT NULL,
    local VARCHAR(16) NOT NULL,
    name VARCHAR(255) NOT NULL,
    UNIQUE KEY uq_voice_actings_localization_va_local (voice_acting_id, local),
    INDEX idx_voice_actings_localization_local (local),
    CONSTRAINT fk_voice_actings_localization_voice_acting
        FOREIGN KEY (voice_acting_id) REFERENCES voice_actings(id) ON DELETE CASCADE
);

COMMIT;