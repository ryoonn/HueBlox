CREATE TABLE IF NOT EXISTS orders (code TEXT PRIMARY KEY, username TEXT NOT NULL, amount INTEGER NOT NULL, total REAL NOT NULL, pay TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'waiting', created_at INTEGER NOT NULL, paid_at INTEGER, processing_at INTEGER, delivered_at INTEGER, ip TEXT NOT NULL, ref TEXT, ref_at INTEGER, stars INTEGER, easy TEXT, fast TEXT, comment TEXT, rated_at INTEGER, claimed_at INTEGER, shown INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS orders_created ON orders (created_at);
CREATE INDEX IF NOT EXISTS orders_ip ON orders (ip, created_at);
CREATE TABLE IF NOT EXISTS fails (ip TEXT NOT NULL, at INTEGER NOT NULL);
-- 'maya' holds {"qr": code text without its checksum, "to": receiver name shown to buyers}
CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
