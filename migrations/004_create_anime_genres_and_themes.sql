-- 004_create_anime_genres_and_themes.sql
-- Create the anime_genres and anime_themes tables to establish many-to-many relationships between anime and their genres/themes.

CREATE TABLE IF NOT EXISTS anime_genres (
    anime_id INT,
    genre_id INT,
    PRIMARY KEY (anime_id, genre_id),
    FOREIGN KEY (anime_id) REFERENCES anime(anime_id) ON DELETE CASCADE,
    FOREIGN KEY (genre_id) REFERENCES genres(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS anime_themes (
    anime_id INT,
    theme_id INT,
    PRIMARY KEY (anime_id, theme_id),
    FOREIGN KEY (anime_id) REFERENCES anime(anime_id) ON DELETE CASCADE,
    FOREIGN KEY (theme_id) REFERENCES themes(id) ON DELETE CASCADE
);