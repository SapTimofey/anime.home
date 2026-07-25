-- 011_create_watch_tables.sql
-- Creates watch sessions/segments and voice acting dictionaries + relation table.

START TRANSACTION;

CREATE TABLE IF NOT EXISTS watch_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    season_id INT NOT NULL,
    watch_iteration INT NOT NULL,
    INDEX idx_watch_sessions_season_id (season_id),
    UNIQUE KEY uq_watch_sessions_season_iteration (season_id, watch_iteration),
    CONSTRAINT fk_watch_sessions_season
        FOREIGN KEY (season_id) REFERENCES season(season_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS watch_segments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    watch_session_id INT NOT NULL,
    episode_from INT NOT NULL,
    episode_to INT NOT NULL,
    `date` DATETIME NOT NULL,
    INDEX idx_watch_segments_watch_session_id (watch_session_id),
    CONSTRAINT fk_watch_segments_watch_session
        FOREIGN KEY (watch_session_id) REFERENCES watch_sessions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS voice_actings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    UNIQUE KEY uq_voice_actings_name (name)
);

CREATE TABLE IF NOT EXISTS watch_session_voice_acting (
    id INT AUTO_INCREMENT PRIMARY KEY,
    watch_session_id INT NOT NULL,
    voice_acting_id INT NOT NULL,
    INDEX idx_wsva_watch_session_id (watch_session_id),
    INDEX idx_wsva_voice_acting_id (voice_acting_id),
    CONSTRAINT fk_wsva_watch_session
        FOREIGN KEY (watch_session_id) REFERENCES watch_sessions(id) ON DELETE CASCADE,
    CONSTRAINT fk_wsva_voice_acting
        FOREIGN KEY (voice_acting_id) REFERENCES voice_actings(id) ON DELETE CASCADE
);

COMMIT;
