import { DatabaseSync } from "node:sqlite";
import fs from "fs";
import path from "path";

const DATA_DIR = process.env.VERCEL
  ? path.join("/tmp", "promptwar-data")
  : path.join(process.cwd(), "data");

const DB_PATH = path.join(DATA_DIR, "promptwar.db");

const globalForDb = globalThis as unknown as {
  __promptWarDb?: DatabaseSync;
};

export function getDb(): DatabaseSync {
  if (!globalForDb.__promptWarDb) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA foreign_keys = ON;");
    initSchema(db);
    try {
      db.exec("UPDATE competition_config SET active_phase = 0 WHERE id = 1;");
    } catch {}
    globalForDb.__promptWarDb = db;
  }
  return globalForDb.__promptWarDb;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student',
      commander_id TEXT UNIQUE NOT NULL,
      avatar TEXT NOT NULL DEFAULT 'cyber-knight',
      college TEXT DEFAULT 'Tech Institute',
      xp INTEGER NOT NULL DEFAULT 0,
      level INTEGER NOT NULL DEFAULT 1,
      coins INTEGER NOT NULL DEFAULT 100,
      total_points INTEGER NOT NULL DEFAULT 0,
      phase1_score INTEGER NOT NULL DEFAULT 0,
      phase2_score INTEGER NOT NULL DEFAULT 0,
      phase3_score INTEGER NOT NULL DEFAULT 0,
      qualified_phase2 INTEGER NOT NULL DEFAULT 0,
      qualified_phase3 INTEGER NOT NULL DEFAULT 0,
      approved INTEGER NOT NULL DEFAULT 1,
      badges TEXT NOT NULL DEFAULT '[]',
      session_id TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS competition_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      active_phase INTEGER NOT NULL DEFAULT 1,
      is_paused INTEGER NOT NULL DEFAULT 0,
      phase1_duration_min INTEGER NOT NULL DEFAULT 20,
      phase2_duration_min INTEGER NOT NULL DEFAULT 30,
      phase3_duration_min INTEGER NOT NULL DEFAULT 30,
      phase1_qualify_pct INTEGER NOT NULL DEFAULT 50,
      phase2_qualify_pct INTEGER NOT NULL DEFAULT 20,
      phase3_top_count INTEGER NOT NULL DEFAULT 3,
      ai_provider TEXT NOT NULL DEFAULT 'openai',
      ai_model TEXT NOT NULL DEFAULT 'gpt-4o-mini',
      ai_endpoint TEXT DEFAULT '',
      ai_max_tokens INTEGER NOT NULL DEFAULT 800,
      ai_temperature REAL NOT NULL DEFAULT 0.2,
      champion_announced INTEGER NOT NULL DEFAULT 0,
      champion_user_id INTEGER DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phase INTEGER NOT NULL,
      category TEXT NOT NULL,
      type TEXT NOT NULL,
      difficulty TEXT NOT NULL DEFAULT 'medium',
      title TEXT NOT NULL,
      prompt_text TEXT NOT NULL,
      starter_code TEXT DEFAULT '',
      options_json TEXT DEFAULT '[]',
      correct_answer TEXT DEFAULT '',
      test_cases_json TEXT DEFAULT '[]',
      marks INTEGER NOT NULL DEFAULT 10,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS assigned_papers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      phase INTEGER NOT NULL,
      question_ids_json TEXT NOT NULL,
      option_orders_json TEXT DEFAULT '{}',
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      submitted_at TEXT DEFAULT NULL,
      total_score INTEGER NOT NULL DEFAULT 0,
      time_taken_sec INTEGER NOT NULL DEFAULT 0,
      UNIQUE(user_id, phase),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      phase INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      answer_text TEXT NOT NULL DEFAULT '',
      is_correct INTEGER NOT NULL DEFAULT 0,
      score INTEGER NOT NULL DEFAULT 0,
      feedback TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, phase, question_id),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(question_id) REFERENCES questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS phase2_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      attempt_number INTEGER NOT NULL,
      user_prompt TEXT NOT NULL,
      ai_output TEXT NOT NULL,
      accuracy_pct INTEGER NOT NULL DEFAULT 0,
      points_awarded INTEGER NOT NULL DEFAULT 0,
      feedback TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, question_id, attempt_number),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(question_id) REFERENCES questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS phase3_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      attempt_number INTEGER NOT NULL,
      user_prompt TEXT NOT NULL,
      ai_response TEXT NOT NULL,
      accuracy_pct INTEGER NOT NULL DEFAULT 0,
      points_awarded INTEGER NOT NULL DEFAULT 0,
      coins_awarded INTEGER NOT NULL DEFAULT 0,
      evaluation_notes TEXT DEFAULT '',
      disputed INTEGER NOT NULL DEFAULT 0,
      admin_reviewed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, question_id, attempt_number),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(question_id) REFERENCES questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS phase2_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      attempt_number INTEGER NOT NULL,
      user_prompt TEXT NOT NULL,
      ai_output TEXT NOT NULL,
      accuracy_pct INTEGER NOT NULL DEFAULT 0,
      points_awarded INTEGER NOT NULL DEFAULT 0,
      feedback TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, question_id, attempt_number),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(question_id) REFERENCES questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS territories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sector TEXT NOT NULL,
      bonus_points INTEGER NOT NULL DEFAULT 15,
      energy_cost INTEGER NOT NULL DEFAULT 30,
      owner_user_id INTEGER DEFAULT NULL,
      captured_at TEXT DEFAULT NULL,
      x_pos INTEGER NOT NULL DEFAULT 50,
      y_pos INTEGER NOT NULL DEFAULT 50,
      color TEXT NOT NULL DEFAULT '#00f0ff'
    );

    CREATE TABLE IF NOT EXISTS tactical_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      cost_coins INTEGER NOT NULL DEFAULT 50,
      max_uses_per_phase INTEGER NOT NULL DEFAULT 1,
      enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS user_inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      item_code TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 0,
      UNIQUE(user_id, item_code),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      target_user_id INTEGER DEFAULT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}
