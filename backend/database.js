const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'nexusbid.db');

let db = null;

async function initializeDatabase() {
  const SQL = await initSqlJs();

  // Load existing database or create new one
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  // Enable WAL mode
  db.run('PRAGMA journal_mode = WAL');
  db.run('PRAGMA foreign_keys = ON');

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      wallet_balance REAL DEFAULT 1000.0,
      escrow_balance REAL DEFAULT 0.0,
      role TEXT DEFAULT 'bidder' CHECK(role IN ('admin', 'bidder')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS auctions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      image_url TEXT,
      start_time DATETIME NOT NULL,
      end_time DATETIME NOT NULL,
      starting_price REAL NOT NULL DEFAULT 0,
      current_highest_bid REAL DEFAULT 0,
      highest_bidder_id INTEGER,
      status TEXT DEFAULT 'scheduled' CHECK(status IN ('scheduled', 'active', 'ended', 'cancelled')),
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (highest_bidder_id) REFERENCES users(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS bids (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      auction_id INTEGER NOT NULL,
      bidder_id INTEGER NOT NULL,
      bid_amount REAL NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (auction_id) REFERENCES auctions(id),
      FOREIGN KEY (bidder_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('deposit', 'withdrawal', 'escrow_lock', 'escrow_release', 'escrow_transfer', 'refund', 'admin_credit', 'admin_debit')),
      amount REAL NOT NULL,
      description TEXT,
      auction_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (auction_id) REFERENCES auctions(id)
    )
  `);

  // Create indexes
  try { db.run('CREATE INDEX IF NOT EXISTS idx_auctions_status ON auctions(status)'); } catch(e) {}
  try { db.run('CREATE INDEX IF NOT EXISTS idx_bids_auction ON bids(auction_id)'); } catch(e) {}
  try { db.run('CREATE INDEX IF NOT EXISTS idx_bids_bidder ON bids(bidder_id)'); } catch(e) {}
  try { db.run('CREATE INDEX IF NOT EXISTS idx_transactions_user ON transactions(user_id)'); } catch(e) {}

  // Seed admin user
  const adminCheck = db.exec("SELECT id FROM users WHERE role = 'admin'");
  if (adminCheck.length === 0 || adminCheck[0].values.length === 0) {
    const bcrypt = require('bcryptjs');
    const hash = bcrypt.hashSync('admin123', 10);
    db.run('INSERT INTO users (username, email, password_hash, wallet_balance, role) VALUES (?, ?, ?, ?, ?)', ['admin', 'admin@nexusbid.com', hash, 99999, 'admin']);
    console.log('Admin user seeded: admin@nexusbid.com / admin123');
  }

  saveDatabase();
  console.log('Database initialized successfully');
}

function saveDatabase() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }
}

// Auto-save every 10 seconds
setInterval(saveDatabase, 10000);

// Helper functions that mimic better-sqlite3 API
function getDb() {
  return db;
}

function runQuery(sql, params = []) {
  db.run(sql, params);
  saveDatabase();
  const result = db.exec('SELECT last_insert_rowid() as id');
  return { lastInsertRowid: result[0]?.values[0]?.[0] };
}

function getOne(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return row;
  }
  stmt.free();
  return null;
}

function getAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

module.exports = { initializeDatabase, getDb, runQuery, getOne, getAll, saveDatabase };
