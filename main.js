const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

if (process.platform === 'linux') {
  app.disableHardwareAcceleration();
}

let mainWindow;
let db;
let SQL;
let dbPath;

async function initDatabase() {
  SQL = await require('sql.js')();

  const userDataPath = app.getPath('userData');
  dbPath = path.join(userDataPath, 'inventory.db');

  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      sku TEXT DEFAULT '',
      category TEXT DEFAULT 'General',
      unit TEXT DEFAULT 'pcs',
      stock INTEGER DEFAULT 0,
      low_stock_alert INTEGER DEFAULT 10,
      cost_price REAL DEFAULT 0,
      sell_price REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS stock_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      note TEXT DEFAULT '',
      date TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id)
    );
  `);

  saveDb();
}

function saveDb() {
  try {
    const data = db.export();
    fs.writeFileSync(dbPath, Buffer.from(data));
  } catch (e) {
    console.error('Failed to save DB:', e);
  }
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function runQuery(sql, params = []) {
  db.run(sql, params);
  const info = db.exec('SELECT last_insert_rowid() as id');
  const lastInsertRowid = info.length ? info[0].values[0][0] : null;
  return { lastInsertRowid };
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#0f1117',
    show: false
  });

  mainWindow.loadFile('src/index.html');
  mainWindow.once('ready-to-show', () => mainWindow.show());
}

app.whenReady().then(async () => {
  await initDatabase();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.on('window-minimize', () => mainWindow.minimize());
ipcMain.on('window-maximize', () => {
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('window-close', () => mainWindow.close());

ipcMain.handle('get-products', () => {
  return queryAll('SELECT * FROM products ORDER BY name ASC');
});

ipcMain.handle('add-product', (_, p) => {
  const result = runQuery(
    `INSERT INTO products (name, sku, category, unit, stock, low_stock_alert, cost_price, sell_price)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [p.name, p.sku || '', p.category || 'General', p.unit || 'pcs',
     p.stock || 0, p.low_stock_alert || 10, p.cost_price || 0, p.sell_price || 0]
  );
  if ((p.stock || 0) > 0) {
    runQuery(
      `INSERT INTO stock_history (product_id, type, quantity, note) VALUES (?, 'add', ?, 'Initial stock')`,
      [result.lastInsertRowid, p.stock]
    );
  }
  saveDb();
  return { id: result.lastInsertRowid, ...p };
});

ipcMain.handle('update-product', (_, p) => {
  runQuery(
    `UPDATE products SET name=?, sku=?, category=?, unit=?,
     low_stock_alert=?, cost_price=?, sell_price=? WHERE id=?`,
    [p.name, p.sku || '', p.category || 'General', p.unit || 'pcs',
     p.low_stock_alert || 10, p.cost_price || 0, p.sell_price || 0, p.id]
  );
  saveDb();
  return true;
});

ipcMain.handle('delete-product', (_, id) => {
  runQuery('DELETE FROM stock_history WHERE product_id = ?', [id]);
  runQuery('DELETE FROM products WHERE id = ?', [id]);
  saveDb();
  return true;
});

ipcMain.handle('stock-operation', (_, { productId, type, quantity, note }) => {
  const rows = queryAll('SELECT * FROM products WHERE id = ?', [productId]);
  if (!rows.length) return { error: 'Product not found' };

  const product = rows[0];
  let newStock = product.stock;
if (process.platform === 'linux') {
  app.disableHardwareAcceleration();
}
  if (type === 'add' || type === 'return') {
    newStock += quantity;
  } else if (type === 'sell' || type === 'remove' || type === 'damage') {
    if (product.stock < quantity) return { error: 'Insufficient stock' };
    newStock -= quantity;
  } else if (type === 'adjust') {
    newStock = quantity;
  }

  runQuery('UPDATE products SET stock = ? WHERE id = ?', [newStock, productId]);
  runQuery(
    `INSERT INTO stock_history (product_id, type, quantity, note) VALUES (?, ?, ?, ?)`,
    [productId, type, quantity, note || '']
  );
  saveDb();
  return { newStock };
});

ipcMain.handle('get-history', (_, opts = {}) => {
  const limit = opts.limit || 200;
  if (opts.productId) {
    return queryAll(
      `SELECT h.*, p.name as product_name, p.unit
       FROM stock_history h JOIN products p ON h.product_id = p.id
       WHERE h.product_id = ? ORDER BY h.date DESC LIMIT ?`,
      [opts.productId, limit]
    );
  }
  return queryAll(
    `SELECT h.*, p.name as product_name, p.unit
     FROM stock_history h JOIN products p ON h.product_id = p.id
     ORDER BY h.date DESC LIMIT ?`,
    [limit]
  );
});

ipcMain.handle('get-stats', () => {
  const totalProducts = queryAll('SELECT COUNT(*) as c FROM products')[0].c;
  const stockRow = queryAll('SELECT SUM(stock) as s FROM products')[0];
  const totalStock = stockRow.s || 0;
  const lowStock = queryAll(
    'SELECT COUNT(*) as c FROM products WHERE stock <= low_stock_alert AND stock > 0'
  )[0].c;
  const outOfStock = queryAll('SELECT COUNT(*) as c FROM products WHERE stock = 0')[0].c;
  const recentActivity = queryAll(
    `SELECT h.*, p.name as product_name FROM stock_history h
     JOIN products p ON h.product_id = p.id
     ORDER BY h.date DESC LIMIT 8`
  );
  return { totalProducts, totalStock, lowStock, outOfStock, recentActivity };
});

ipcMain.handle('search-products', (_, query) => {
  const q = `%${query}%`;
  return queryAll(
    'SELECT * FROM products WHERE name LIKE ? OR sku LIKE ? OR category LIKE ? ORDER BY name ASC',
    [q, q, q]
  );
});