import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export function openDb(filename=':memory:') {
  if (filename !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(filename)), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL, plan TEXT NOT NULL DEFAULT 'free' CHECK(plan IN ('free','premium')),
      stripe_customer_id TEXT, stripe_subscription_id TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL, category TEXT NOT NULL, description TEXT DEFAULT '', business_type TEXT DEFAULT 'physical',
      size TEXT DEFAULT 'small', location_text TEXT DEFAULT 'Nasr City, Cairo', latitude REAL DEFAULT 30.0595,
      longitude REAL DEFAULT 31.3453, radius_km REAL DEFAULT 2, budget REAL NOT NULL DEFAULT 0,
      opening_date TEXT, status TEXT DEFAULT 'planning' CHECK(status IN ('idea','planning','active','completed')),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      title TEXT NOT NULL, description TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','progress','done')),
      priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low','medium','high')),
      due_date TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS resources (
      id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      name TEXT NOT NULL, type TEXT DEFAULT 'equipment', quantity REAL DEFAULT 1, unit_cost REAL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      name TEXT NOT NULL, contact_name TEXT DEFAULT '', phone TEXT DEFAULT '', email TEXT DEFAULT '', notes TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS product_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      name TEXT NOT NULL COLLATE NOCASE, created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL, name TEXT NOT NULL, sku TEXT DEFAULT '',
      category TEXT DEFAULT 'general', unit TEXT DEFAULT 'unit', sale_price REAL NOT NULL DEFAULT 0,
      cost_price REAL NOT NULL DEFAULT 0, stock_quantity REAL NOT NULL DEFAULT 0, reorder_level REAL NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS inventory_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK(type IN ('in','out','adjustment')), quantity REAL NOT NULL CHECK(quantity > 0),
      note TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      customer_name TEXT DEFAULT '', payment_method TEXT NOT NULL DEFAULT 'cash', total_amount REAL NOT NULL CHECK(total_amount >= 0),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS sale_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT, sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL, product_name TEXT NOT NULL,
      quantity REAL NOT NULL CHECK(quantity > 0), unit_price REAL NOT NULL CHECK(unit_price >= 0), line_total REAL NOT NULL CHECK(line_total >= 0)
    );
    CREATE TABLE IF NOT EXISTS financial_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK(type IN ('income','expense')), title TEXT NOT NULL,
      category TEXT DEFAULT 'general', amount REAL NOT NULL CHECK(amount >= 0), date TEXT DEFAULT CURRENT_DATE,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS market_analyses (
      id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      competitor_count INTEGER NOT NULL, avg_rating REAL, rent_min REAL, rent_max REAL,
      score INTEGER, risk TEXT, recommendation TEXT, strengths_json TEXT, weaknesses_json TEXT,
      opportunities_json TEXT, places_json TEXT, reviews_json TEXT, source_mode TEXT DEFAULT 'demo',
      rent_mode TEXT DEFAULT 'sample', ai_mode TEXT DEFAULT 'heuristic', locale TEXT NOT NULL DEFAULT 'en', created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS customer_analytics (
      id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      sentiment_json TEXT NOT NULL, complaints_json TEXT NOT NULL, appreciated_services_json TEXT NOT NULL,
      preferences_json TEXT NOT NULL, product_categories_json TEXT NOT NULL,
      competitor_strengths_json TEXT NOT NULL, competitor_weaknesses_json TEXT NOT NULL,
      marketing_suggestions_json TEXT NOT NULL, review_count INTEGER NOT NULL DEFAULT 0,
      source_mode TEXT DEFAULT 'demo', ai_mode TEXT DEFAULT 'heuristic', locale TEXT NOT NULL DEFAULT 'en', created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
      role TEXT CHECK(role IN ('user','assistant')), content TEXT NOT NULL,
      mode TEXT DEFAULT 'demo', locale TEXT NOT NULL DEFAULT 'en', created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
      message TEXT NOT NULL, is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS rent_samples (
      id INTEGER PRIMARY KEY AUTOINCREMENT, area TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'all',
      rent_min REAL NOT NULL, rent_max REAL NOT NULL, source TEXT NOT NULL, observed_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_projects_user ON projects(user_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
    CREATE INDEX IF NOT EXISTS idx_fin_project ON financial_records(project_id);
    CREATE INDEX IF NOT EXISTS idx_suppliers_project ON suppliers(project_id);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_product_categories_project_name ON product_categories(project_id,name);
    CREATE INDEX IF NOT EXISTS idx_products_project ON products(project_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_product ON inventory_movements(product_id);
    CREATE INDEX IF NOT EXISTS idx_sales_project ON sales(project_id);
    CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON sale_items(sale_id);
    CREATE INDEX IF NOT EXISTS idx_customer_analytics_project ON customer_analytics(project_id);
  `);
  for (const [table,column] of [['market_analyses','locale'],['customer_analytics','locale'],['chat_messages','locale']]) {
    const present=db.prepare(`PRAGMA table_info(${table})`).all().some(row=>row.name===column);
    if(!present)db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} TEXT NOT NULL DEFAULT 'en'`);
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS market_analysis_translations (
      analysis_id INTEGER NOT NULL REFERENCES market_analyses(id) ON DELETE CASCADE,
      locale TEXT NOT NULL CHECK(locale IN ('en','ar')), content_json TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(analysis_id,locale)
    );
    CREATE TABLE IF NOT EXISTS customer_analytics_translations (
      analytics_id INTEGER NOT NULL REFERENCES customer_analytics(id) ON DELETE CASCADE,
      locale TEXT NOT NULL CHECK(locale IN ('en','ar')), content_json TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(analytics_id,locale)
    );
    CREATE TABLE IF NOT EXISTS chat_message_translations (
      message_id INTEGER NOT NULL REFERENCES chat_messages(id) ON DELETE CASCADE,
      locale TEXT NOT NULL CHECK(locale IN ('en','ar')), content TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(message_id,locale)
    );
  `);
  db.exec(`
    INSERT OR IGNORE INTO product_categories (project_id,name)
    SELECT id,'General' FROM projects;
    INSERT OR IGNORE INTO product_categories (project_id,name)
    SELECT DISTINCT project_id,
      CASE WHEN TRIM(COALESCE(category,''))='' OR LOWER(TRIM(category))='general'
        THEN 'General' ELSE TRIM(category) END
    FROM products;
    UPDATE products SET category=(
      SELECT name FROM product_categories
      WHERE product_categories.project_id=products.project_id
        AND product_categories.name=CASE WHEN TRIM(COALESCE(products.category,''))='' THEN 'General' ELSE TRIM(products.category) END COLLATE NOCASE
      LIMIT 1
    )
    WHERE EXISTS (
      SELECT 1 FROM product_categories
      WHERE product_categories.project_id=products.project_id
        AND product_categories.name=CASE WHEN TRIM(COALESCE(products.category,''))='' THEN 'General' ELSE TRIM(products.category) END COLLATE NOCASE
    );
  `);
  const count = db.prepare('SELECT COUNT(*) AS n FROM rent_samples').get().n;
  if (!count) {
    const insert = db.prepare('INSERT INTO rent_samples (area,category,rent_min,rent_max,source,observed_at) VALUES (?,?,?,?,?,?)');
    for (const sample of [
      ['Nasr City','all',25000,40000],['New Cairo','all',30000,55000],['Maadi','all',22000,45000],['Heliopolis','all',24000,48000],['Giza','all',18000,35000],['6th of October','all',19000,38000]
    ]) insert.run(...sample,'Illustrative student dataset - NOT verified rental listings','2026-11-01');
  }
  return db;
}

function normalizeValue(value) {
  return typeof value === 'bigint' ? Number(value) : value;
}

function normalizeRow(row) {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [key, normalizeValue(value)]));
}

function wrapTursoClient(client, allowTransactions=true) {
  const db = {
    type: 'Turso (libSQL)',
    async close() {
      await client.close();
    },
    prepare(sql) {
      return {
        async all(...args) {
          const result = await client.execute({ sql, args });
          return result.rows.map(normalizeRow);
        },
        async get(...args) {
          const result = await client.execute({ sql, args });
          return result.rows.length ? normalizeRow(result.rows[0]) : undefined;
        },
        async run(...args) {
          const result = await client.execute({ sql, args });
          return {
            lastInsertRowid: normalizeValue(result.lastInsertRowid),
            changes: result.rowsAffected,
          };
        },
      };
    },
  };

  if (allowTransactions) {
    db.transaction = async (work) => {
      const transaction = await client.transaction('write');
      try {
        const result = await work(wrapTursoClient(transaction, false));
        await transaction.commit();
        return result;
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    };
  }
  return db;
}

export async function applyTursoSchema(client, schema) {
  await client.batch(schema.map(({ sql }) => ({
    sql: sql
      .replace(/^CREATE TABLE(?!\s+IF NOT EXISTS)\s+/i, 'CREATE TABLE IF NOT EXISTS ')
      .replace(/^CREATE\s+(UNIQUE\s+)?INDEX(?!\s+IF NOT EXISTS)\s+/i, (_, unique='') => `CREATE ${unique}INDEX IF NOT EXISTS `),
  })), 'write');
}

export async function openTursoDb({ url=process.env.TURSO_DATABASE_URL, authToken=process.env.TURSO_AUTH_TOKEN }={}) {
  if (!url || !authToken) {
    throw new Error('TURSO_DATABASE_URL and TURSO_AUTH_TOKEN must be configured');
  }

  const { createClient } = await import('@libsql/client');
  const client = createClient({ url, authToken });
  const local = openDb(':memory:');

  try {
    await client.execute('PRAGMA foreign_keys = ON');
    const schema = local.prepare(
      "SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END"
    ).all();
    await applyTursoSchema(client, schema);

    const samples = local.prepare(
      'SELECT area,category,rent_min,rent_max,source,observed_at FROM rent_samples'
    ).all();
    await client.batch(samples.map((sample) => ({
      sql: 'INSERT OR IGNORE INTO rent_samples (area,category,rent_min,rent_max,source,observed_at) VALUES (?,?,?,?,?,?)',
      args: [sample.area,sample.category,sample.rent_min,sample.rent_max,sample.source,sample.observed_at],
    })), 'write');
  } finally {
    local.close();
  }

  return wrapTursoClient(client);
}

export function publicUser(u) { return {id:u.id,name:u.name,email:u.email,plan:u.plan,created_at:u.created_at}; }
export const ownProject = (db,userId,projectId) => db.prepare('SELECT * FROM projects WHERE id=? AND user_id=?').get(projectId,userId);
