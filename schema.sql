CREATE TABLE IF NOT EXISTS orders (code TEXT PRIMARY KEY, username TEXT NOT NULL, amount INTEGER NOT NULL, total REAL NOT NULL, pay TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'waiting', created_at INTEGER NOT NULL, paid_at INTEGER, processing_at INTEGER, delivered_at INTEGER, ip TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS orders_created ON orders (created_at);
CREATE INDEX IF NOT EXISTS orders_ip ON orders (ip, created_at);
CREATE TABLE IF NOT EXISTS fails (ip TEXT NOT NULL, at INTEGER NOT NULL);
