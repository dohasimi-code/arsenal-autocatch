// Each entry upgrades the database by one version. Never edit an old entry; add a new one.
export const MIGRATIONS: string[] = [
  /* v1 */ `
  CREATE TABLE profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL DEFAULT '',
    membership_reference TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE TABLE preferences (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    max_price_pence INTEGER NOT NULL CHECK (max_price_pence >= 0),
    required_ticket_count INTEGER NOT NULL CHECK (required_ticket_count >= 1),
    accept_lower INTEGER NOT NULL,
    accept_upper INTEGER NOT NULL,
    any_row INTEGER NOT NULL,
    sound_on INTEGER NOT NULL
  );
  CREATE TABLE categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tier TEXT NOT NULL CHECK (tier IN ('Lower','Upper')),
    accepted INTEGER NOT NULL,
    sort_order INTEGER NOT NULL
  );
  CREATE TABLE block_map (
    block TEXT PRIMARY KEY,
    stand TEXT NOT NULL,
    tier TEXT NOT NULL CHECK (tier IN ('Lower','Upper')),
    category_id TEXT REFERENCES categories(id),
    verified INTEGER NOT NULL DEFAULT 0,
    note TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    opponent TEXT NOT NULL,
    competition TEXT NOT NULL,
    venue TEXT NOT NULL,
    kickoff_at TEXT NOT NULL,
    budget_pence INTEGER,
    exchange_url TEXT,
    notes TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE sale_windows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    opens_at TEXT NOT NULL,
    closes_at TEXT,
    source_url TEXT
  );
  CREATE TABLE ticket_checks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    match_id INTEGER REFERENCES matches(id) ON DELETE SET NULL,
    source TEXT NOT NULL,
    block TEXT, row TEXT, seat TEXT,
    price_pence INTEGER, quantity INTEGER,
    category_id TEXT,
    status TEXT NOT NULL,
    reason TEXT NOT NULL,
    confidence REAL NOT NULL,
    fingerprint TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
  );
  CREATE TABLE notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    ticket_check_id INTEGER REFERENCES ticket_checks(id) ON DELETE CASCADE,
    sale_window_id INTEGER REFERENCES sale_windows(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  `,
  /* v2: Phase 2 */ `
  ALTER TABLE sale_windows RENAME COLUMN source_url TO source_note;
  CREATE TABLE fired_reminders (
    key TEXT PRIMARY KEY,
    fired_at TEXT NOT NULL
  );
  CREATE INDEX idx_ticket_checks_created ON ticket_checks(created_at);
  CREATE INDEX idx_notifications_created ON notifications(created_at);
  `
]
