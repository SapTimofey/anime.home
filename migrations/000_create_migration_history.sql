-- 000_create_migration_history.sql
-- Initialize migration tracking table and mark this migration as baseline.

CREATE TABLE IF NOT EXISTS migration_history (
    migration_name VARCHAR(255) PRIMARY KEY,
    executed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT IGNORE INTO migration_history (migration_name)
VALUES ('000_create_migration_history.sql');
