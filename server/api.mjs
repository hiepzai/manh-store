import { resolve } from 'node:path';
import { paymentMethods } from '@cop-store/payment';
import { StoreError, hashPassword, openStore, policy, publicUser, verifyPassword } from './database.mjs';
import { exportOrders } from './exportOrders.mjs';

export const dataDirectory = resolve(process.env.MANH_STORE_DATA_DIR || '.store-data');
const cookieName = 'manh_session';
const maxBodyBytes = 64 * 1024;
const imageKeys = new Set(['laptop', 'phone', 'headphones', 'keyboard', 'mouse', 'earbuds', 'speaker']);
const idPattern = /^[a-z0-9-]{1,64}$/i;
const mediaPattern = /^\/api\/media\/([a-f0-9-]{36})$/;
const maxImageBytes = 1024 * 1024;
const maxProductBytes = 7 * 1024 * 1024;

function respond(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(JSON.stringify(body));
}

function readToken(request) {
  const match = request.headers.cookie?.split(';').find((cookie) => cookie.trimStart().startsWith(cookieName + '='));
  const value = match?.trim().slice(cookieName.length + 1) ?? '';
  return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : '';
}

function setCookie(request, response, token, age) {
  const secure = request.socket.encrypted || process.env.MANH_SECURE_COOKIES === '1';
  response.setHeader('Set-Cookie', `${cookieName}=${token}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`);
}

function requireRole(user, role) {
  if (!user) throw new StoreError(401, 'Vui lòng đăng nhập để tiếp tục.');
  if (user.role !== role) throw new StoreError(403, 'Tài khoản này không có quyền truy cập.');
}

async function readBody(request, limit = maxBodyBytes) {
  const type = (request.headers['content-type'] || '').split(';')[0].trim();
  if (type !== 'application/json') throw new StoreError(415, 'Yêu cầu cần dữ liệu JSON.');
  const origin = request.headers.origin;
  if (request.headers['sec-fetch-site'] === 'cross-site' || (origin && !sameHost(origin, request.headers.host))) {
    throw new StoreError(403, 'Nguồn gửi yêu cầu không hợp lệ.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) {
      request.resume();
      throw new StoreError(413, 'Dữ liệu vượt quá giới hạn cho phép.');
    }
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {
    // The response below also covers valid JSON with the wrong shape.
  }
  throw new StoreError(400, 'Dữ liệu không hợp lệ.');
}

function sameHost(origin, host) {
  try { return new URL(origin).host === host; } catch { return false; }
}

function text(value, maximum, label, minimum = 1) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (clean.length < minimum || clean.length > maximum) throw new StoreError(400, `${label} không hợp lệ.`);
  return clean;
}

function integer(value, minimum, maximum, label) {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new StoreError(400, `${label} phải nằm trong khoảng ${minimum.toLocaleString('vi-VN')}–${maximum.toLocaleString('vi-VN')}.`);
  }
  return value;
}

function emailAddress(value) {
  const email = text(value, 160, 'Email').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new StoreError(400, 'Email không hợp lệ.');
  return email;
}

function username(value) {
  const name = text(value, 32, 'Tên đăng nhập', 3).toLowerCase();
  if (!/^[a-z0-9_.-]+$/.test(name)) throw new StoreError(400, 'Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm, gạch dưới hoặc gạch nối.');
  return name;
}

function credentials(body, registering) {
  const identifier = registering ? emailAddress(body.email) : text(body.identifier ?? body.email, 160, 'Email hoặc tên đăng nhập').toLowerCase();
  if (typeof body.password !== 'string' || body.password.length < (registering ? 10 : 1) || body.password.length > 128) {
    throw new StoreError(400, registering ? 'Mật khẩu cần từ 10 đến 128 ký tự.' : 'Mật khẩu không hợp lệ.');
  }
  return { identifier, password: body.password };
}

function imageInput(value) {
  if (typeof value === 'string' && value.startsWith('data:')) {
    const match = /^data:(image\/(?:png|jpeg|webp));base64,([a-z0-9+/]+={0,2})$/i.exec(value);
    if (!match) throw new StoreError(400, 'Chỉ tải ảnh JPG, PNG hoặc WebP.');
    const type = match[1].toLowerCase();
    const bytes = Buffer.from(match[2], 'base64');
    if (bytes.length > maxImageBytes) throw new StoreError(413, 'Mỗi ảnh tải lên tối đa 1 MB.');
    const valid = {
      'image/png': bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a',
      'image/jpeg': bytes.subarray(0, 3).toString('hex') === 'ffd8ff',
      'image/webp': bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP',
    };
    if (!valid[type]) throw new StoreError(400, 'Nội dung ảnh không khớp với định dạng đã chọn.');
    return { type, bytes };
  }
  const image = text(value, 600, 'Ảnh sản phẩm');
  if (imageKeys.has(image) || mediaPattern.test(image)) return image;
  try {
    const url = new URL(image);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {
    // Invalid URLs are handled with the same message as unsupported schemes.
  }
  throw new StoreError(400, 'Chọn ảnh có sẵn, tải ảnh lên hoặc nhập liên kết HTTPS hợp lệ.');
}

function productInput(body, editing) {
  const name = text(body.name, 100, 'Tên sản phẩm');
  const category = text(body.category, 24, 'Danh mục');
  if (!Object.hasOwn(policy.categories, category)) throw new StoreError(400, 'Danh mục không hợp lệ.');
  const image = imageInput(body.image);
  const gallery = body.gallery ?? [];
  if (!Array.isArray(gallery) || gallery.length > 4) throw new StoreError(400, 'Có thể thêm tối đa 4 ảnh phụ.');
  if (!Array.isArray(body.specs) || body.specs.length > 16) throw new StoreError(400, 'Tối đa 16 thông số mỗi sản phẩm.');
  const specs = body.specs.map((pair) => {
    if (!Array.isArray(pair) || pair.length !== 2) throw new StoreError(400, 'Thông số phải có tên và giá trị.');
    return [text(pair[0], 70, 'Tên thông số'), text(pair[1], 150, 'Giá trị thông số')];
  });
  if (typeof body.active !== 'boolean') throw new StoreError(400, 'Trạng thái hiển thị không hợp lệ.');
  return {
    name, category, image, gallery: gallery.map(imageInput), specs,
    description: text(body.description, 1400, 'Mô tả sản phẩm'),
    price: integer(body.price, 1, 1_000_000_000, 'Giá bán'),
    stock: integer(body.stock, 0, 100_000, 'Tồn kho'),
    active: body.active,
    version: editing ? integer(body.version, 1, Number.MAX_SAFE_INTEGER, 'Phiên bản') : 1,
  };
}

function cartImport(body) {
  const requestId = text(body.requestId, 64, 'Mã giỏ hàng');
  if (!idPattern.test(requestId) || !Array.isArray(body.items) || body.items.length > 100) {
    throw new StoreError(400, 'Giỏ hàng không hợp lệ.');
  }
  const items = body.items.map((item) => {
    const id = text(item?.id, 64, 'Mã sản phẩm');
    if (!idPattern.test(id)) throw new StoreError(400, 'Mã sản phẩm không hợp lệ.');
    return { id, quantity: integer(item.quantity, 1, 100_000, 'Số lượng') };
  });
  return { requestId, items };
}

function orderInput(body) {
  const requestId = text(body.requestId, 64, 'Mã yêu cầu');
  if (!idPattern.test(requestId) || !Array.isArray(body.cart) || !body.cart.length || body.cart.length > 100) {
    throw new StoreError(400, 'Giỏ hàng không hợp lệ hoặc đang trống.');
  }
  const ids = new Set();
  const cart = body.cart.map((item) => {
    const id = text(item?.id, 64, 'Mã sản phẩm');
    if (!idPattern.test(id) || ids.has(id)) throw new StoreError(400, 'Giỏ hàng có sản phẩm không hợp lệ.');
    ids.add(id);
    return {
      id,
      quantity: integer(item.quantity, 1, 100_000, 'Số lượng'),
      unitPrice: integer(item.unitPrice, 1, 1_000_000_000, 'Đơn giá'),
    };
  });
  const name = text(body.customer?.name, 100, 'Họ và tên');
  const phone = text(body.customer?.phone, 22, 'Số điện thoại');
  const address = text(body.customer?.address, 250, 'Địa chỉ');
  const city = text(body.customer?.city, 100, 'Tỉnh hoặc thành phố');
  if (!/^\+?\d{9,12}$/.test(phone.replace(/[ ()-]/g, ''))) throw new StoreError(400, 'Số điện thoại cần có 9–12 chữ số.');
  if (!Object.hasOwn(paymentMethods, body.payment)) throw new StoreError(400, 'Chọn phương thức thanh toán hợp lệ.');
  const input = { requestId, cart, customer: { name, phone, address, city }, payment: body.payment };
  if (body.payment === 'bank' && body.transferAmount !== undefined) {
    input.transferAmount = integer(body.transferAmount, 0, Number.MAX_SAFE_INTEGER, 'Số tiền đã chuyển');
  }
  if (body.payment === 'bank' && body.transferReference !== undefined) {
    input.transferReference = text(body.transferReference, 64, 'Mã tham chiếu chuyển khoản');
  }
  if (body.payment === 'card' && body.testCard !== undefined) {
    if (body.testCard !== 'approved' && body.testCard !== 'declined') throw new StoreError(400, 'Chọn thẻ thử nghiệm hợp lệ.');
    input.testCard = body.testCard;
  }
  return input;
}

export async function createStoreApi(directory = dataDirectory, { demo = false } = {}) {
  const store = openStore(directory);
  try {
    if (demo) await store.initializeDemoAccounts();
    else await store.initializeAdmin();
  } catch (error) {
    store.close();
    throw error;
  }
  const loginAttempts = new Map();
  let passwordChecks = 0;

  async function passwordWork(request, work) {
    const address = request.socket.remoteAddress || 'local';
    const now = Date.now();
    for (const [key, entry] of loginAttempts) {
      if (entry.until <= now) loginAttempts.delete(key);
    }
    const entry = loginAttempts.get(address) ?? { count: 0, until: now + 5 * 60 * 1000 };
    if (entry.count >= 20 || passwordChecks >= 2) throw new StoreError(429, 'Có quá nhiều yêu cầu đăng nhập. Hãy thử lại sau.');
    entry.count++;
    loginAttempts.set(address, entry);
    passwordChecks++;
    try { return await work(); } finally { passwordChecks--; }
  }

  async function handle(request, response, path) {
    const method = request.method;
    const token = readToken(request);
    const user = store.sessionUser(token);

    if (method === 'GET' && path === '/api/products') return respond(response, 200, { products: store.products() });
    if (method === 'GET' && path === '/api/session') return respond(response, 200, { user });
    const media = path.match(mediaPattern);
    if (method === 'GET' && media) {
      const found = store.media(media[1]);
      if (!found) return respond(response, 404, { error: 'Không tìm thấy ảnh.' });
      response.writeHead(200, {
        'Content-Type': found.type, 'Content-Length': found.bytes.length,
        'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff',
      });
      return response.end(found.bytes);
    }

    if (method === 'POST' && (path === '/api/login' || path === '/api/register')) {
      const body = await readBody(request);
      const registering = path === '/api/register';
      const { identifier, password } = credentials(body, registering);

      const signedIn = await passwordWork(request, async () => {
        if (registering) {
          const name = text(body.name, 100, 'Họ và tên', 2);
          const handle = body.username === undefined ? undefined : username(body.username);
          return store.addCustomer({ name, email: identifier, username: handle, password: await hashPassword(password) });
        }
        const found = store.findUser(identifier);
        const matches = await verifyPassword(password, found?.password);
        if (!found || !matches || (body.portal === 'admin' && found.role !== 'admin')) {
          throw new StoreError(401, 'Thông tin đăng nhập không đúng cho khu vực này.');
        }
        return publicUser(found);
      });

      const session = store.issueSession(signedIn.id, token);
      setCookie(request, response, session.token, session.maxAge);
      return respond(response, registering ? 201 : 200, { user: signedIn });
    }

    if (method === 'POST' && path === '/api/logout') {
      await readBody(request);
      store.endSession(token);
      setCookie(request, response, '', 0);
      return respond(response, 200, { user: null });
    }

    if (method === 'GET' && path === '/api/payment/wallet') {
      requireRole(user, 'customer');
      return respond(response, 200, { balance: store.walletBalance(user.id) });
    }

    if (path === '/api/orders') {
      requireRole(user, 'customer');
      if (method === 'GET') return respond(response, 200, { orders: store.customerOrders(user.id) });
      if (method === 'POST') {
        const input = orderInput(await readBody(request));
        return respond(response, 201, { order: store.placeOrder(user.id, input) });
      }
    }

    if (path === '/api/cart' || path === '/api/cart/import') {
      requireRole(user, 'customer');
      if (path === '/api/cart/import' && method === 'POST') {
        const { requestId, items } = cartImport(await readBody(request));
        return respond(response, 200, { cart: store.importCart(user.id, requestId, items) });
      }
      if (path === '/api/cart' && method === 'GET') return respond(response, 200, { cart: store.cart(user.id) });
      if (path === '/api/cart' && method === 'PATCH') {
        const body = await readBody(request);
        const id = text(body.id, 64, 'Mã sản phẩm');
        if (!idPattern.test(id)) throw new StoreError(400, 'Mã sản phẩm không hợp lệ.');
        const difference = body.difference === null ? null : integer(body.difference, -100_000, 100_000, 'Số lượng');
        return respond(response, 200, { cart: store.changeCart(user.id, id, difference) });
      }
    }

    if (path.startsWith('/api/admin/')) {
      requireRole(user, 'admin');
      if (method === 'GET' && path === '/api/admin/snapshot') {
        const users = store.customers();
        return respond(response, 200, { products: store.products(true), orders: store.adminOrders(), users, customers: users.filter((account) => account.role === 'customer') });
      }
      if (method === 'GET' && path === '/api/admin/orders/export') {
        const file = await exportOrders(store.adminOrders());
        response.writeHead(200, {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': 'attachment; filename="manh-store-don-hang.xlsx"',
          'Cache-Control': 'no-store',
        });
        return response.end(file);
      }
      if (method === 'POST' && path === '/api/admin/products') {
        return respond(response, 201, { product: store.saveProduct(null, productInput(await readBody(request, maxProductBytes), false)) });
      }
      const product = path.match(/^\/api\/admin\/products\/([a-z0-9-]+)$/i);
      if (method === 'PUT' && product) {
        return respond(response, 200, { product: store.saveProduct(product[1], productInput(await readBody(request, maxProductBytes), true)) });
      }
      if (method === 'DELETE' && product) {
        const { version } = await readBody(request);
        store.removeProduct(product[1], integer(version, 1, Number.MAX_SAFE_INTEGER, 'Phiên bản'));
        return respond(response, 200, { deleted: true });
      }
      const order = path.match(/^\/api\/admin\/orders\/([a-z0-9-]+)$/i);
      if (method === 'PATCH' && order) {
        const { status, currentStatus } = await readBody(request);
        if (!Object.hasOwn(policy.statuses, status) || !Object.hasOwn(policy.statuses, currentStatus)) {
          throw new StoreError(400, 'Trạng thái đơn hàng không hợp lệ.');
        }
        return respond(response, 200, { order: store.updateOrder(order[1], status, currentStatus) });
      }
      if (method === 'DELETE' && order) {
        const { currentStatus } = await readBody(request);
        if (!Object.hasOwn(policy.statuses, currentStatus)) throw new StoreError(400, 'Trạng thái đơn hàng không hợp lệ.');
        store.archiveOrder(order[1], currentStatus);
        return respond(response, 200, { archived: true });
      }
      const account = path.match(/^\/api\/admin\/users\/([a-z0-9-]+)$/i);
      if (method === 'PATCH' && account) {
        const body = await readBody(request);
        if (body.role !== 'admin' && body.role !== 'customer') throw new StoreError(400, 'Quyền tài khoản không hợp lệ.');
        return respond(response, 200, { user: store.updateUser(account[1], user.id, {
          name: text(body.name, 100, 'Họ và tên', 2), email: emailAddress(body.email), role: body.role,
        }) });
      }
      if (method === 'DELETE' && account) {
        await readBody(request);
        store.removeUser(account[1], user.id);
        return respond(response, 200, { deleted: true });
      }
    }

    return respond(response, 404, { error: 'Không tìm thấy dữ liệu được yêu cầu.' });
  }

  function middleware(request, response, next) {
    const path = request.url?.split('?')[0] || '';
    if (!path.startsWith('/api/')) return next();
    return handle(request, response, path).catch((error) => {
      if (error instanceof StoreError) return respond(response, error.status, { error: error.message });
      console.error('[Mạnh store]', error);
      if (!response.headersSent) respond(response, 500, { error: 'Có lỗi khi xử lý yêu cầu. Vui lòng thử lại.' });
    });
  }

  return { middleware, close: store.close };
}
