import { strict as assert } from 'node:assert';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import ExcelJS from 'exceljs';
import { createStoreApi } from '../server/api.mjs';

function caller(middleware) {
  return function call(url, { method = 'GET', body, cookie, origin } = {}) {
    const request = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
    Object.assign(request, {
      url, method, socket: { remoteAddress: 'test' },
      headers: { host: 'localhost:5173', 'content-type': 'application/json', cookie, origin },
    });
    return new Promise((resolve, reject) => {
      const response = {
        headers: {},
        setHeader(name, value) { this.headers[name] = value; },
        writeHead(status, headers) { this.status = status; Object.assign(this.headers, headers); },
        end(value) {
          const type = this.headers['Content-Type'];
          resolve({ status: this.status, body: type.startsWith('application/json') ? JSON.parse(value) : Buffer.from(value), type, cookie: this.headers['Set-Cookie']?.split(';')[0] });
        },
      };
      middleware(request, response, () => reject(new Error('API middleware did not handle ' + url)));
    });
  };
}

test('phân quyền khách và admin, giữ tồn kho và cô lập đơn theo tài khoản', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'manh-store-test-'));
  let app;
  try {
    app = await createStoreApi(directory);
    const call = caller(app.middleware);
    const access = await readFile(join(directory, 'admin-access.txt'), 'utf8');
    const [email, password] = access.trim().split('\n').map((line) => line.split(': ')[1]);
    assert.notEqual(password, '12345678');
    const admin = await call('/api/login', { method: 'POST', body: { email, password, portal: 'admin' } });
    assert.equal(admin.body.user.role, 'admin');
    const register = (number) => call('/api/register', { method: 'POST', body: { name: 'Khách mẫu ' + number, email: `customer${number}@example.test`, password: 'Demo-password-123', role: 'admin' } });
    const customer = await register(1);
    const other = await register(2);
    assert.equal(customer.body.user.role, 'customer');
    assert.equal((await call('/api/admin/snapshot')).status, 401);
    assert.equal((await call('/api/admin/snapshot', { cookie: customer.cookie })).status, 403);
    assert.equal((await call('/api/orders', { cookie: admin.cookie })).status, 403);
    assert.equal((await call('/api/admin/products', { method: 'POST', body: {}, cookie: customer.cookie })).status, 403);
    assert.equal((await call('/api/logout', { method: 'POST', body: {}, cookie: customer.cookie, origin: 'https://elsewhere.test' })).status, 403);

    const catalog = await call('/api/products');
    const product = catalog.body.products[0];
    const body = {
      requestId: 'test-order-key',
      customer: { name: 'Khách mẫu', phone: '0900000000', address: 'Đường Mẫu', city: 'Hà Nội' },
      cart: [{ id: product.id, quantity: 1, unitPrice: product.price }],
      payment: 'cash',
    };
    const badPrice = { ...body, cart: [{ ...body.cart[0], unitPrice: 1 }] };
    const orderRequest = (body) => call('/api/orders', { method: 'POST', body, cookie: customer.cookie });
    assert.equal((await orderRequest(badPrice)).status, 409);
    const placed = await orderRequest(body);
    assert.equal(placed.status, 201);
    assert.equal(placed.body.order.status, 'pending');
    assert.equal(placed.body.order.totals.total, product.price);
    assert.equal((await orderRequest(body)).body.order.id, placed.body.order.id);
    assert.equal((await call('/api/products')).body.products[0].stock, product.stock - 1);
    assert.deepEqual((await call('/api/orders', { cookie: other.cookie })).body.orders, []);
    assert.equal((await call('/api/orders', { cookie: customer.cookie })).body.orders.length, 1);

    const orderUrl = '/api/admin/orders/' + placed.body.order.id;
    assert.equal((await call(orderUrl, { method: 'PATCH', body: { currentStatus: 'pending', status: 'delivered' }, cookie: admin.cookie })).status, 409);
    const cancelled = await call(orderUrl, { method: 'PATCH', body: { currentStatus: 'pending', status: 'cancelled' }, cookie: admin.cookie });
    assert.equal(cancelled.status, 200);
    assert.equal((await call('/api/products')).body.products[0].stock, product.stock);
    assert.equal((await call('/api/orders', { cookie: customer.cookie })).body.orders[0].status, 'cancelled');

    const snapshot = (await call('/api/admin/snapshot', { cookie: admin.cookie })).body;
    assert.equal(snapshot.customers.length, 2);
    assert.equal(snapshot.orders.length, 1);
    const current = snapshot.products[0];
    const productUpdate = (body) => call('/api/admin/products/' + current.id, { method: 'PUT', body, cookie: admin.cookie });
    assert.equal((await productUpdate({ ...current, active: false })).status, 200);
    assert.equal((await productUpdate(current)).status, 409);
    assert.equal((await call('/api/products')).body.products.some((item) => item.id === product.id), false);

    await call('/api/logout', { method: 'POST', body: {}, cookie: customer.cookie });
    assert.equal((await call('/api/orders', { cookie: customer.cookie })).status, 401);

    app.close();
    app = await createStoreApi(directory);
    assert.equal((await caller(app.middleware)('/api/admin/snapshot', { cookie: admin.cookie })).body.orders[0].status, 'cancelled');
  } finally {
    app?.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test('chế độ demo tạo tài khoản cho hai vai trò và giữ tài khoản khi khởi động lại', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'manh-demo-accounts-'));
  let app;
  try {
    const signIn = (username, portal) => caller(app.middleware)('/api/login', {
      method: 'POST', body: { identifier: username, password: '12345678', portal },
    });
    app = await createStoreApi(directory, { demo: true });
    const admin = await signIn('admin', 'admin');
    const customer = await signIn('user', 'shop');
    assert.equal(admin.status, 200);
    assert.equal(admin.body.user.role, 'admin');
    assert.equal(customer.status, 200);
    assert.equal(customer.body.user.role, 'customer');
    assert.equal((await signIn('user', 'admin')).status, 401);

    app.close();
    app = await createStoreApi(directory, { demo: true });
    const snapshot = await caller(app.middleware)('/api/admin/snapshot', { cookie: admin.cookie });
    assert.equal(snapshot.status, 200);
    assert.deepEqual(snapshot.body.users.map(({ id }) => id).sort(), [admin.body.user.id, customer.body.user.id].sort());
  } finally {
    app?.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test('giỏ theo tài khoản, ảnh sản phẩm, tài khoản quản trị và xuất Excel', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'manh-reference-'));
  const app = await createStoreApi(directory);
  try {
    const call = caller(app.middleware);
    const [email, password] = (await readFile(join(directory, 'admin-access.txt'), 'utf8')).trim().split('\n').map((line) => line.split(': ')[1]);
    const admin = await call('/api/login', { method: 'POST', body: { email, password } });
    const registered = await call('/api/register', { method: 'POST', body: { name: 'Khách thử', username: 'khach-thu', email: 'khach@example.test', password: 'Test-password-102' } });
    const customer = await call('/api/login', { method: 'POST', body: { identifier: 'khach-thu', password: 'Test-password-102' } });
    assert.equal(customer.body.user.id, registered.body.user.id);
    const asAdmin = (url, method = 'GET', body) => call('/api/admin/' + url, { method, body, cookie: admin.cookie });
    const asCustomer = (url, method = 'GET', body) => call('/api/' + url, { method, body, cookie: customer.cookie });
    assert.equal((await asCustomer('admin/orders/export')).status, 403);

    const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a3WQAAAAASUVORK5CYII=';
    const item = { name: 'Loa mới', category: 'audio', price: 420000, stock: 8, image, gallery: ['speaker', image, 'earbuds', 'headphones'], description: 'Ảnh thử nghiệm.', specs: [], active: true };
    const added = await asAdmin('products', 'POST', item);
    assert.equal(added.status, 201);
    const product = added.body.product;
    assert.equal(product.gallery.length, 4);
    assert.equal((await asAdmin('products', 'POST', { ...item, gallery: [...item.gallery, 'phone'] })).status, 400);
    const picture = await call(product.image);
    assert.equal(picture.type, 'image/png');
    assert.equal(picture.body.toString('hex', 0, 8), '89504e470d0a1a0a');

    const imported = { requestId: 'demo-import', items: [{ id: product.id, quantity: 2 }] };
    assert.equal((await asCustomer('cart/import', 'POST', imported)).body.cart[product.id], 2);
    assert.equal((await asCustomer('cart/import', 'POST', imported)).body.cart[product.id], 2);
    assert.equal((await asCustomer('cart', 'PATCH', { id: product.id, difference: 1 })).body.cart[product.id], 3);
    const draft = {
      requestId: 'demo-order', cart: [{ id: product.id, quantity: 3, unitPrice: product.price }],
      customer: { name: 'Khách thử', phone: '0900000000', address: 'Địa chỉ thử', city: 'Hà Nội' }, payment: 'wallet',
    };
    const initialBalance = (await asCustomer('payment/wallet')).body.balance;
    assert.equal((await asCustomer('orders', 'POST', { ...draft, payment: 'card', testCard: 'declined' })).status, 402);
    assert.equal((await asCustomer('orders', 'POST', { ...draft, payment: 'bank', transferAmount: 1 })).status, 402);
    assert.equal((await asCustomer('cart')).body.cart[product.id], 3);
    assert.deepEqual((await asCustomer('orders')).body.orders, []);
    const order = await asCustomer('orders', 'POST', draft);
    assert.equal(order.status, 201);
    assert.equal((await asCustomer('cart')).body.cart[product.id], undefined);
    const payment = order.body.order.paymentTransaction;
    assert.match(payment.id, /^GD-/);
    assert.equal(payment.status, 'paid');
    assert.equal((await asCustomer('orders', 'POST', draft)).body.order.paymentTransaction.id, payment.id);
    assert.equal((await asCustomer('payment/wallet')).body.balance, initialBalance - order.body.order.totals.total);

    const report = await asAdmin('orders/export');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(report.body);
    assert.equal(workbook.getWorksheet('Đơn hàng').getCell('H2').value, order.body.order.totals.total);
    assert.equal(workbook.getWorksheet('Đơn hàng').getCell('J2').value, 'khach-thu');
    assert.equal(workbook.getWorksheet('Chi tiết sản phẩm').getCell('B2').value, product.name);

    const archived = await asAdmin('orders/' + order.body.order.id, 'DELETE', { currentStatus: 'pending' });
    assert.equal(archived.status, 200);
    const cancelled = (await asCustomer('orders')).body.orders[0];
    assert.equal(cancelled.status, 'cancelled');
    assert.equal(cancelled.paymentTransaction.status, 'refunded');
    assert.equal((await asCustomer('payment/wallet')).body.balance, initialBalance);
    const snapshot = (await asAdmin('snapshot')).body;
    const latest = snapshot.products.find((item) => item.id === product.id);
    assert.equal(latest.stock, product.stock);
    assert.equal((await asAdmin('products/' + product.id, 'DELETE', { version: latest.version })).status, 200);
    assert.equal((await call('/api/products')).body.products.some((item) => item.id === product.id), false);
    const userId = customer.body.user.id;
    const edited = await asAdmin('users/' + userId, 'PATCH', { name: 'Khách đã sửa', email: 'khach@example.test', role: 'customer' });
    assert.equal(edited.body.user.name, 'Khách đã sửa');
    assert.equal((await asAdmin('users/' + admin.body.user.id, 'DELETE', {})).status, 409);
    assert.equal((await asAdmin('users/' + userId, 'DELETE', {})).status, 200);
    assert.equal((await asCustomer('orders')).status, 401);
  } finally {
    app.close();
    await rm(directory, { recursive: true, force: true });
  }
});
