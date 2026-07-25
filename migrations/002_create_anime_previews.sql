-- 002_create_anime_previews.sql
-- Create the anime_previews table to store preview images and color data for anime.

CREATE TABLE IF NOT EXISTS anime_previews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    anime_id INT NOT NULL,
    season VARCHAR(255),
    image VARCHAR(255) NOT NULL,
    colors JSON,
    FOREIGN KEY (anime_id) REFERENCES anime(anime_id) ON DELETE CASCADE
);