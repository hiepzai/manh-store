import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import { collectCash, PaymentDeclined, processPayment, reversePayment } from '@cop-store/payment';

export const policy = JSON.parse(readFileSync(new URL('../shared/store-policy.json', import.meta.url), 'utf8'));
const seedProducts = JSON.parse(readFileSync(new URL('../shared/seed-products.json', import.meta.url), 'utf8'));
const derive = promisify(scrypt);
const scryptOptions = { N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 * 1024 };
const sessionAge = 7 * 24 * 60 * 60;
const demoWalletCredit = 3_000_000;

export class StoreError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function digest(token) { return createHash('sha256').update(token).digest('hex'); }
export function publicUser({ id, name, email, username, role }) { return { id, name, email, username, role }; }

function productFromRow(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    price: row.price,
    stock: row.stock,
    image: row.image,
    gallery: JSON.parse(row.gallery),
    description: row.description,
    specs: JSON.parse(row.specs),
    active: Boolean(row.active),
    version: row.version,
  };
}

function orderFromRow(row) {
  return { ...JSON.parse(row.snapshot), status: row.status, updatedAt: row.updatedAt };
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, 32, scryptOptions);
  return salt.toString('hex') + ':' + key.toString('hex');
}

export async function verifyPassword(password, stored = '0'.repeat(32) + ':' + '0'.repeat(64)) {
  const [salt, expected] = stored.split(':').map((item) => Buffer.from(item, 'hex'));
  const actual = await derive(password, salt, expected.length, scryptOptions);
  return timingSafeEqual(actual, expected);
}

export function openStore(dataDirectory) {
  mkdirSync(dataDirectory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(dataDirectory, 'store.sqlite'));
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin', 'customer')),
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      digest TEXT PRIMARY KEY,
      userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expiresAt INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price INTEGER NOT NULL CHECK (price > 0),
      stock INTEGER NOT NULL CHECK (stock >= 0),
      image TEXT NOT NULL,
      description TEXT NOT NULL,
      specs TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
      version INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL REFERENCES users(id),
      requestId TEXT NOT NULL,
      requestBody TEXT NOT NULL,
      snapshot TEXT NOT NULL,
      status TEXT NOT NULL,
      placedAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      UNIQUE (userId, requestId)
    );
    CREATE INDEX IF NOT EXISTS orders_user ON orders (userId, placedAt DESC);
    CREATE TABLE IF NOT EXISTS payment_wallets (
      userId TEXT PRIMARY KEY REFERENCES users(id),
      balance INTEGER NOT NULL CHECK (balance >= 0)
    );
    CREATE TABLE IF NOT EXISTS product_media (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      bytes BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS customer_carts (
      userId TEXT NOT NULL REFERENCES users(id),
      productId TEXT NOT NULL REFERENCES products(id),
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      PRIMARY KEY (userId, productId)
    );
    CREATE TABLE IF NOT EXISTS cart_imports (
      userId TEXT NOT NULL REFERENCES users(id),
      requestId TEXT NOT NULL,
      PRIMARY KEY (userId, requestId)
    );
  `);

  function transaction(task) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = task();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function ensureColumn(table, name, definition) {
    if (!db.prepare(`PRAGMA table_info(${table})`).all().some((column) => column.name === name)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
    }
  }

  function defaultUsername(email, id) {
    const prefix = email.split('@')[0].replace(/[^a-z0-9_.-]/g, '').slice(0, 22) || 'khach';
    return db.prepare('SELECT 1 FROM users WHERE username = ?').get(prefix) ? `${prefix}-${id.slice(0, 8)}` : prefix;
  }

  function insertUser({ name, email, password, username, role }, id = randomUUID()) {
    const user = { id, name, email, username: username || defaultUsername(email, id), role };
    db.prepare('INSERT INTO users (id, name, email, password, role, createdAt, username) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, name, email, password, role, new Date().toISOString(), user.username);
    return user;
  }

  function saveImage(image) {
    if (typeof image === 'string') {
      if (image.startsWith('/api/media/') && !db.prepare('SELECT 1 FROM product_media WHERE id = ?').get(image.slice('/api/media/'.length))) {
        throw new StoreError(400, 'Không tìm thấy ảnh đã lưu.');
      }
      return image;
    }
    const id = randomUUID();
    db.prepare('INSERT INTO product_media VALUES (?, ?, ?)').run(id, image.type, image.bytes);
    return `/api/media/${id}`;
  }

  function insertProduct(product, id = randomUUID()) {
    db.prepare(`INSERT INTO products
      (id, name, category, price, stock, image, description, specs, active, gallery)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, product.name, product.category, product.price, product.stock, saveImage(product.image),
        product.description, JSON.stringify(product.specs), Number(product.active), JSON.stringify((product.gallery ?? []).map(saveImage)));
    return productFromRow(db.prepare('SELECT * FROM products WHERE id = ?').get(id));
  }

  transaction(() => {
    ensureColumn('users', 'username', 'TEXT');
    ensureColumn('users', 'deletedAt', 'TEXT');
    ensureColumn('products', 'gallery', `TEXT NOT NULL DEFAULT '[]'`);
    ensureColumn('products', 'deletedAt', 'TEXT');
    ensureColumn('orders', 'archivedAt', 'TEXT');
    for (const user of db.prepare('SELECT id, email FROM users WHERE username IS NULL ORDER BY createdAt').all()) {
      db.prepare('UPDATE users SET username = ? WHERE id = ?').run(defaultUsername(user.email, user.id), user.id);
    }
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS user_username ON users (username)');
    if (!db.prepare('SELECT 1 FROM products LIMIT 1').get()) {
      for (const product of seedProducts) insertProduct({ ...product, active: true }, product.id);
    }
  });

  async function initializeAdmin() {
    if (db.prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").get()) return;
    const email = 'admin@manhstore.local';
    const password = randomBytes(18).toString('base64url');
    const stored = await hashPassword(password);
    transaction(() => {
      if (db.prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").get()) return;
      const file = join(dataDirectory, 'admin-access.txt');
      writeFileSync(file, `Email: ${email}\nMật khẩu: ${password}\n`, { mode: 0o600 });
      insertUser({ name: 'Quản trị viên', email, password: stored, role: 'admin' });
    });
  }

  async function initializeDemoAccounts() {
    const accountExists = db.prepare('SELECT 1 FROM users WHERE username = ?');
    const accounts = [
      { name: 'Quản trị viên', email: 'admin@manhstore.local', username: 'admin', role: 'admin' },
      { name: 'Khách hàng', email: 'user@manhstore.local', username: 'user', role: 'customer' },
    ];
    const missingAccounts = accounts.filter(({ username }) => !accountExists.get(username));
    if (!missingAccounts.length) return;

    const newAccounts = await Promise.all(missingAccounts.map(async (account) => ({
      ...account,
      password: await hashPassword('12345678'),
    })));
    transaction(() => {
      for (const account of newAccounts) {
        if (!accountExists.get(account.username)) insertUser(account);
      }
    });
  }

  function cartContents(userId) {
    const rows = db.prepare(`SELECT customer_carts.productId, MIN(customer_carts.quantity, products.stock) AS quantity
      FROM customer_carts JOIN products ON products.id = customer_carts.productId
      WHERE userId = ? AND products.active = 1 AND products.stock > 0 AND products.deletedAt IS NULL`).all(userId);
    return Object.fromEntries(rows.map(({ productId, quantity }) => [productId, quantity]));
  }

  function writeCartQuantity(userId, productId, quantity) {
    if (quantity <= 0) {
      db.prepare('DELETE FROM customer_carts WHERE userId = ? AND productId = ?').run(userId, productId);
    } else {
      db.prepare(`INSERT INTO customer_carts VALUES (?, ?, ?)
        ON CONFLICT (userId, productId) DO UPDATE SET quantity = excluded.quantity`).run(userId, productId, quantity);
    }
  }

  function restoreStock(order) {
    const restore = db.prepare('UPDATE products SET stock = stock + ?, version = version + 1 WHERE id = ?');
    for (const item of order.items) restore.run(item.quantity, item.productId);
  }

  function walletBalance(userId) {
    return db.prepare('SELECT balance FROM payment_wallets WHERE userId = ?').get(userId)?.balance ?? demoWalletCredit;
  }

  function saveWalletBalance(userId, payment) {
    if (payment.balanceAfter === undefined) return;
    db.prepare('INSERT INTO payment_wallets VALUES (?, ?) ON CONFLICT(userId) DO UPDATE SET balance = excluded.balance')
      .run(userId, payment.balanceAfter);
  }

  function updatePayment(snapshot, userId, status) {
    const previous = snapshot.paymentTransaction;
    if (!previous) return;
    let payment = previous;
    if (status === 'cancelled') payment = reversePayment(previous, walletBalance(userId));
    else if (status === 'delivered') payment = collectCash(previous);
    if (payment === previous) return;
    saveWalletBalance(userId, payment);
    snapshot.paymentTransaction = payment;
    snapshot.paymentResult = payment.message;
  }

  return {
    initializeAdmin,
    initializeDemoAccounts,
    walletBalance,
    close: () => db.close(),

    findUser(identifier) {
      return db.prepare('SELECT * FROM users WHERE (email = ? OR username = ?) AND deletedAt IS NULL').get(identifier, identifier);
    },

    addCustomer({ name, email, password, username }) {
      return transaction(() => {
        if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
          throw new StoreError(409, 'Email này đã được đăng ký.');
        }
        const id = randomUUID();
        const handle = username || defaultUsername(email, id);
        if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(handle)) {
          throw new StoreError(409, 'Tên đăng nhập này đã được sử dụng.');
        }
        return insertUser({ name, email, password, username: handle, role: 'customer' }, id);
      });
    },

    issueSession(userId, previousToken) {
      const token = randomBytes(32).toString('base64url');
      const now = Math.floor(Date.now() / 1000);
      db.prepare('DELETE FROM sessions WHERE expiresAt <= ? OR digest = ?').run(now, digest(previousToken));
      db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), userId, now + sessionAge);
      return { token, maxAge: sessionAge };
    },

    sessionUser(token) {
      if (!token) return null;
      const user = db.prepare(`SELECT users.* FROM sessions
        JOIN users ON users.id = sessions.userId WHERE sessions.digest = ? AND sessions.expiresAt > ? AND users.deletedAt IS NULL`)
        .get(digest(token), Math.floor(Date.now() / 1000));
      return user ? publicUser(user) : null;
    },

    endSession(token) {
      if (token) db.prepare('DELETE FROM sessions WHERE digest = ?').run(digest(token));
    },

    products(admin = false) {
      const query = admin ? 'SELECT * FROM products WHERE deletedAt IS NULL ORDER BY rowid' : 'SELECT * FROM products WHERE active = 1 AND deletedAt IS NULL ORDER BY rowid';
      return db.prepare(query).all().map(productFromRow);
    },

    saveProduct(id, product) {
      return transaction(() => {
        if (!id) return insertProduct(product);
        const result = db.prepare(`UPDATE products SET name = ?, category = ?, price = ?, stock = ?,
          image = ?, description = ?, specs = ?, active = ?, gallery = ?, version = version + 1
          WHERE id = ? AND version = ? AND deletedAt IS NULL`)
          .run(product.name, product.category, product.price, product.stock, saveImage(product.image), product.description,
            JSON.stringify(product.specs), Number(product.active), JSON.stringify(product.gallery.map(saveImage)), id, product.version);
        if (!result.changes) throw new StoreError(409, 'Sản phẩm vừa thay đổi. Hãy tải lại dữ liệu trước khi lưu.');
        return productFromRow(db.prepare('SELECT * FROM products WHERE id = ?').get(id));
      });
    },

    removeProduct(id, version) {
      const result = db.prepare(`UPDATE products SET active = 0, deletedAt = ?, version = version + 1
        WHERE id = ? AND version = ? AND deletedAt IS NULL`).run(new Date().toISOString(), id, version);
      if (!result.changes) throw new StoreError(409, 'Sản phẩm vừa thay đổi. Hãy tải lại dữ liệu.');
    },

    media(id) {
      return db.prepare('SELECT type, bytes FROM product_media WHERE id = ?').get(id);
    },

    cart: cartContents,

    changeCart(userId, id, difference) {
      return transaction(() => {
        if (difference === null) writeCartQuantity(userId, id, 0);
        else {
          const product = db.prepare('SELECT stock FROM products WHERE id = ? AND active = 1 AND deletedAt IS NULL').get(id);
          if (!product) throw new StoreError(404, 'Sản phẩm không còn bán.');
          const previous = db.prepare('SELECT quantity FROM customer_carts WHERE userId = ? AND productId = ?').get(userId, id)?.quantity ?? 0;
          const next = Math.min(previous, product.stock) + difference;
          if (next > product.stock) throw new StoreError(409, 'Số lượng trong giỏ đã đạt giới hạn tồn kho.');
          writeCartQuantity(userId, id, next);
        }
        return cartContents(userId);
      });
    },

    importCart(userId, requestId, items) {
      return transaction(() => {
        const result = db.prepare('INSERT OR IGNORE INTO cart_imports VALUES (?, ?)').run(userId, requestId);
        if (result.changes) {
          const previous = cartContents(userId);
          for (const { id, quantity } of items) {
            const product = db.prepare('SELECT stock FROM products WHERE id = ? AND active = 1 AND deletedAt IS NULL').get(id);
            if (product) writeCartQuantity(userId, id, Math.min(product.stock, (previous[id] ?? 0) + quantity));
          }
        }
        return cartContents(userId);
      });
    },

    customerOrders(userId) {
      return db.prepare('SELECT * FROM orders WHERE userId = ? ORDER BY placedAt DESC').all(userId).map(orderFromRow);
    },

    adminOrders() {
      return db.prepare(`SELECT orders.*, users.email AS accountEmail, users.username AS accountUsername FROM orders
        JOIN users ON users.id = orders.userId WHERE archivedAt IS NULL ORDER BY placedAt DESC`)
        .all().map((row) => ({ ...orderFromRow(row), accountEmail: row.accountEmail, accountUsername: row.accountUsername }));
    },

    customers() {
      return db.prepare(`SELECT users.id, users.name, users.email, users.username, users.role, users.createdAt, COUNT(orders.id) AS orderCount
        FROM users LEFT JOIN orders ON orders.userId = users.id WHERE users.deletedAt IS NULL
        GROUP BY users.id ORDER BY users.createdAt DESC`).all();
    },

    updateUser(id, actor, { name, email, role }) {
      return transaction(() => {
        const user = db.prepare('SELECT * FROM users WHERE id = ? AND deletedAt IS NULL').get(id);
        if (!user) throw new StoreError(404, 'Không tìm thấy tài khoản.');
        if (actor === id && role !== user.role) throw new StoreError(409, 'Bạn chỉ có thể đổi quyền của tài khoản khác.');
        if (db.prepare('SELECT 1 FROM users WHERE email = ? AND id <> ?').get(email, id)) {
          throw new StoreError(409, 'Email này đã được đăng ký.');
        }
        db.prepare('UPDATE users SET name = ?, email = ?, role = ? WHERE id = ?').run(name, email, role, id);
        if (role !== user.role) db.prepare('DELETE FROM sessions WHERE userId = ?').run(id);
        return publicUser({ ...user, name, email, role });
      });
    },

    removeUser(id, actor) {
      if (id === actor) throw new StoreError(409, 'Bạn chỉ có thể xóa tài khoản khác.');
      return transaction(() => {
        const removed = db.prepare('UPDATE users SET deletedAt = ? WHERE id = ? AND deletedAt IS NULL').run(new Date().toISOString(), id);
        if (!removed.changes) throw new StoreError(404, 'Không tìm thấy tài khoản.');
        db.prepare('DELETE FROM sessions WHERE userId = ?').run(id);
        db.prepare('DELETE FROM customer_carts WHERE userId = ?').run(id);
      });
    },

    placeOrder(userId, input) {
      return transaction(() => {
        const { requestId, cart, customer } = input;
        const requestBody = JSON.stringify(input);
        const previous = db.prepare('SELECT * FROM orders WHERE userId = ? AND requestId = ?').get(userId, requestId);
        if (previous) {
          if (previous.requestBody !== requestBody) throw new StoreError(409, 'Giỏ hàng của lần đặt trước đã thay đổi.');
          return orderFromRow(previous);
        }

        const items = cart.map(({ id, quantity, unitPrice }) => {
          const product = db.prepare('SELECT * FROM products WHERE id = ? AND active = 1 AND deletedAt IS NULL').get(id);
          if (!product || quantity > product.stock || unitPrice !== product.price) {
            throw new StoreError(409, 'Giá hoặc tồn kho vừa thay đổi. Hãy kiểm tra giỏ hàng và thử lại.');
          }
          return { productId: id, name: product.name, quantity, unitPrice: product.price };
        });
        const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
        const shipping = subtotal < policy.shipping.freeAt ? policy.shipping.fee : 0;
        const totals = { subtotal, shipping, total: subtotal + shipping };
        const placedAt = new Date().toISOString();
        const id = 'M-' + randomUUID().slice(0, 12).toUpperCase();
        let payment;
        try {
          payment = processPayment(input.payment, totals.total, input, walletBalance(userId));
        } catch (error) {
          if (error instanceof PaymentDeclined) throw new StoreError(402, error.message);
          throw error;
        }
        saveWalletBalance(userId, payment);
        const snapshot = {
          id, placedAt, items, totals, customer,
          paymentLabel: policy.payments[input.payment],
          paymentResult: payment.message,
          paymentTransaction: payment,
        };
        const decrement = db.prepare('UPDATE products SET stock = stock - ?, version = version + 1 WHERE id = ?');
        for (const item of items) {
          decrement.run(item.quantity, item.productId);
          const previous = db.prepare('SELECT quantity FROM customer_carts WHERE userId = ? AND productId = ?').get(userId, item.productId)?.quantity ?? 0;
          writeCartQuantity(userId, item.productId, previous - item.quantity);
        }
        db.prepare('INSERT INTO orders (id, userId, requestId, requestBody, snapshot, status, placedAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .run(id, userId, requestId, requestBody, JSON.stringify(snapshot), 'pending', placedAt, placedAt);
        return { ...snapshot, status: 'pending', updatedAt: placedAt };
      });
    },

    updateOrder(id, status, currentStatus) {
      return transaction(() => {
        const row = db.prepare('SELECT * FROM orders WHERE id = ? AND archivedAt IS NULL').get(id);
        if (!row) throw new StoreError(404, 'Không tìm thấy đơn hàng.');
        if (row.status !== currentStatus || !policy.transitions[row.status].includes(status)) {
          throw new StoreError(409, 'Trạng thái đơn vừa thay đổi hoặc không thể chuyển. Hãy tải lại dữ liệu.');
        }
        const snapshot = JSON.parse(row.snapshot);
        if (status === 'cancelled') restoreStock(snapshot);
        updatePayment(snapshot, row.userId, status);
        const updatedAt = new Date().toISOString();
        db.prepare('UPDATE orders SET status = ?, updatedAt = ?, snapshot = ? WHERE id = ?').run(status, updatedAt, JSON.stringify(snapshot), id);
        return { ...snapshot, status, updatedAt };
      });
    },

    archiveOrder(id, currentStatus) {
      return transaction(() => {
        const row = db.prepare('SELECT * FROM orders WHERE id = ? AND archivedAt IS NULL').get(id);
        if (!row) throw new StoreError(404, 'Không tìm thấy đơn hàng.');
        if (row.status !== currentStatus || row.status === 'shipping') {
          throw new StoreError(409, 'Chỉ lưu trữ đơn khi trạng thái đã được cập nhật và đơn đã dừng giao.');
        }
        const shouldCancel = policy.transitions[row.status].includes('cancelled');
        const snapshot = JSON.parse(row.snapshot);
        if (shouldCancel) {
          restoreStock(snapshot);
          updatePayment(snapshot, row.userId, 'cancelled');
        }
        const now = new Date().toISOString();
        db.prepare('UPDATE orders SET status = ?, updatedAt = ?, archivedAt = ?, snapshot = ? WHERE id = ?')
          .run(shouldCancel ? 'cancelled' : row.status, now, now, JSON.stringify(snapshot), id);
      });
    },
  };
}
