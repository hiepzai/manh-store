import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { formatAmount } from '@cop-store/payment';
import { ArrowLeft, Download, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { Header } from '../../components/Header';
import { SkipLink } from '../../components/SkipLink';
import { api, errorText, type Account, type AdminCustomer, type AdminOrder, type AdminSnapshot } from '../../store/api';
import { paths } from '../../store/routes';
import { PriceBreakdown } from '../cart/OrderSummary';
import { categories, normalizeSearch, type Product } from '../catalog/catalog';
import { ProductImage } from '../catalog/ProductCard';
import { orderDate, orderStatuses, orderTransitions, type OrderStatus } from '../orders/orderModel';
import { OrderStatusBadge } from '../orders/Orders';
import { ProductEditor } from './ProductEditor';
import { RevenueChart } from './RevenueChart';
import { UserEditor } from './UserEditor';

export function Admin({ path, user, onLogout }: { path: string; user: Account; onLogout: () => void }) {
  const [data, setData] = useState<AdminSnapshot | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await api<AdminSnapshot>('/admin/snapshot'));
    } catch (failure) {
      setError(errorText(failure));
    }
  }, []);

  useEffect(() => { void load(); }, [load, path]);

  function savedTo(message: string, destination: string) {
    setSaved(message);
    window.location.hash = destination;
  }

  async function remove(endpoint: string, payload: object, prompt: string, message: string, destination?: string) {
    if (removing || !window.confirm(prompt)) return;
    setRemoving(true);
    setError('');
    setSaved('');
    try {
      await api(endpoint, 'DELETE', payload);
      await load();
      setSaved(message);
      if (destination) window.location.hash = destination;
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setRemoving(false);
    }
  }

  function removeOrder(order: AdminOrder, destination?: string) {
    void remove(`/admin/orders/${order.id}`, { currentStatus: order.status },
      `Lưu trữ đơn ${order.id}? Đơn đang chờ hoặc đã xác nhận sẽ được hủy và trả hàng về kho.`,
      'Đã lưu trữ đơn hàng.', destination);
  }

  function page() {
    if (!data) return error ? <button className="button button-secondary" onClick={() => void load()}>Thử lại</button> : <p role="status">Đang tải dữ liệu quản trị…</p>;
    if (path === paths.admin) return <Dashboard orders={data.orders} onArchive={removeOrder} busy={removing} />;
    if (path === paths.adminProducts) return <Inventory products={data.products} busy={removing} onRemove={(product) => {
      void remove(`/admin/products/${product.id}`, { version: product.version }, `Xóa ${product.name} khỏi cửa hàng?`, 'Đã xóa sản phẩm.');
    }} />;
    if (path === `${paths.adminProducts}/them`) return <ProductEditor key={path} onSaved={() => savedTo('Đã lưu sản phẩm.', paths.adminProducts)} />;
    if (path.startsWith(paths.adminProducts + '/')) {
      const product = data.products.find((item) => item.id === path.slice(paths.adminProducts.length + 1));
      if (product) return <ProductEditor key={product.id} product={product} onSaved={() => savedTo('Đã lưu sản phẩm.', paths.adminProducts)} />;
    }
    if (path === paths.adminOrders) return <AdminOrders orders={data.orders} onArchive={removeOrder} busy={removing} />;
    if (path.startsWith(paths.adminOrders + '/')) {
      const order = data.orders.find((item) => item.id === path.slice(paths.adminOrders.length + 1));
      if (order) return <AdminOrderDetail key={order.id} order={order} onSaved={load} onArchive={() => removeOrder(order, paths.adminOrders)} archiving={removing} />;
    }
    if (path === paths.adminCustomers) return <CustomerDirectory accounts={data.users} currentId={user.id} busy={removing} onRemove={(account) => {
      void remove(`/admin/users/${account.id}`, {}, `Xóa tài khoản @${account.username}?`, 'Đã xóa tài khoản.');
    }} />;
    if (path.startsWith(paths.adminCustomers + '/')) {
      const account = data.users.find((item) => item.id === path.slice(paths.adminCustomers.length + 1));
      if (account) return <UserEditor key={account.id} account={account} currentId={user.id} onSaved={() => savedTo('Đã cập nhật tài khoản.', paths.adminCustomers)} />;
    }
    return <><h1>Không tìm thấy trang</h1><a className="text-link" href={paths.admin}>Về tổng quan</a></>;
  }

  return (
    <div className="reference-admin">
      <SkipLink />
      <Header count={0} path={path} query="" user={user} products={data?.products.filter((product) => product.active) ?? []} onLogout={onLogout} />
      <main className="admin-main" id="main-content" tabIndex={-1}>
        <div className="reference-admin-tools">
          <span>Quản trị cửa hàng</span>
          <button className="icon-button" aria-label="Tải lại dữ liệu" title="Tải lại dữ liệu" onClick={() => void load()}><RefreshCw size={18} aria-hidden="true" /></button>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {saved && <p className="admin-message" role="status">{saved}<button className="text-link" onClick={() => setSaved('')}>Đóng</button></p>}
        {page()}
      </main>
    </div>
  );
}

interface OrderTableProps {
  orders: AdminOrder[];
  onArchive: (order: AdminOrder) => void;
  busy: boolean;
}

function ExcelLink() {
  return <a className="button button-success" href="/api/admin/orders/export" download><Download size={17} aria-hidden="true" /> Xuất Excel</a>;
}

function Dashboard({ orders, onArchive, busy }: OrderTableProps) {
  return (
    <>
      <div className="admin-heading"><h1>Bảng điều khiển</h1></div>
      <RevenueChart orders={orders} />
      <section className="panel admin-section reference-orders-panel">
        <div className="admin-section-heading"><h2>Thông tin đơn hàng</h2><ExcelLink /></div>
        <OrderTable orders={orders} onArchive={onArchive} busy={busy} />
      </section>
    </>
  );
}

function TableRegion({ children, label }: { children: ReactNode; label: string }) {
  return <div className="table-region" role="region" aria-label={label} tabIndex={0}>{children}</div>;
}

function Inventory({ products, busy, onRemove }: { products: Product[]; busy: boolean; onRemove: (product: Product) => void }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const visible = products.filter((product) => {
    const status = product.active ? 'active' : 'hidden';
    return (filter === 'all' || (filter === 'low' ? product.active && product.stock <= 3 : status === filter))
      && normalizeSearch(product.name).includes(normalizeSearch(search));
  });

  return (
    <>
      <div className="admin-heading admin-heading--split">
        <div><h1>Quản lý sản phẩm</h1><p>Quản lý danh mục, giá và số lượng trong kho.</p></div>
        <a className="button button-primary" href={paths.adminProducts + '/them'}><Plus size={19} aria-hidden="true" /> Thêm sản phẩm</a>
      </div>
      <section className="panel admin-section" aria-label="Danh sách sản phẩm">
        <div className="admin-toolbar">
          <label className="admin-search"><Search size={18} aria-hidden="true" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm sản phẩm" aria-label="Tìm sản phẩm trong kho" /></label>
          <label className="sort-select">Hiển thị <select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">Tất cả</option><option value="active">Đang bán</option><option value="hidden">Đã ẩn</option><option value="low">Sắp hết</option></select></label>
        </div>
        {!visible.length ? <p className="admin-empty" role="status">Không có sản phẩm phù hợp.</p> : (
          <TableRegion label="Bảng sản phẩm">
            <table className="admin-table">
              <thead><tr><th scope="col">Sản phẩm</th><th className="reference-description-column" scope="col">Mô tả</th><th scope="col">Danh mục</th><th className="table-number" scope="col">Giá bán</th><th className="table-number" scope="col">Tồn kho</th><th scope="col">Hiển thị</th><th scope="col"><span className="sr-only">Thao tác</span></th></tr></thead>
              <tbody>{visible.map((product) => (
                <tr key={product.id}>
                  <td><div className="admin-product-cell"><ProductImage product={product} lazy /><strong>{product.name}</strong></div></td>
                  <td className="reference-description-column">{product.description}</td>
                  <td>{categories[product.category].name}</td>
                  <td className="table-number">{formatAmount(product.price)}</td>
                  <td className="table-number"><span className={product.stock <= 3 ? 'stock-low' : undefined}>{product.stock}</span></td>
                  <td><span className={`order-status order-status--${product.active ? 'delivered' : 'neutral'}`}>{product.active ? 'Đang bán' : 'Đã ẩn'}</span></td>
                  <td><div className="reference-row-actions">
                    <a className="button button-warning" href={`${paths.adminProducts}/${product.id}`} aria-label={`Sửa ${product.name}`}>Sửa</a>
                    <button type="button" className="button button-danger" disabled={busy} onClick={() => onRemove(product)} aria-label={`Xóa ${product.name}`}><Trash2 size={15} aria-hidden="true" /> Xóa</button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
          </TableRegion>
        )}
      </section>
    </>
  );
}

function OrderTable({ orders, onArchive, busy }: OrderTableProps) {
  if (!orders.length) return <p className="admin-empty">Chưa có đơn hàng phù hợp.</p>;
  return (
    <TableRegion label="Bảng đơn hàng">
      <table className="admin-table admin-order-table">
        <thead><tr><th scope="col">Mã đơn</th><th className="order-customer-column" scope="col">Khách hàng</th><th className="table-number" scope="col">Tổng tiền</th><th scope="col">Trạng thái</th><th className="reference-description-column" scope="col">Sản phẩm</th><th scope="col">Thao tác</th></tr></thead>
        <tbody>{orders.map((order) => (
          <tr key={order.id}>
            <td>
              <a className="text-link table-action" href={`${paths.adminOrders}/${order.id}`}>{order.id}</a>
              <small>{orderDate.format(new Date(order.placedAt))}</small>
              <small className="order-customer-inline">{order.customer.name}</small>
            </td>
            <td className="order-customer-column">{order.customer.name}</td>
            <td className="table-number">{formatAmount(order.totals.total)}</td>
            <td><OrderStatusBadge status={order.status} /></td>
            <td className="reference-description-column">{order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}</td>
            <td><button type="button" className="button button-danger" disabled={busy || order.status === 'shipping'} onClick={() => onArchive(order)} aria-label={`Lưu trữ đơn ${order.id}`}>Lưu trữ</button></td>
          </tr>
        ))}</tbody>
      </table>
    </TableRegion>
  );
}

function AdminOrders({ orders, onArchive, busy }: OrderTableProps) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const filtered = orders.filter((order) => (status === 'all' || order.status === status)
    && normalizeSearch(`${order.id} ${order.customer.name} ${order.accountEmail}`).includes(normalizeSearch(search)));

  return (
    <>
      <div className="admin-heading admin-heading--split"><div><h1>Đơn hàng</h1><p>Theo dõi và cập nhật tiến độ giao hàng.</p></div><ExcelLink /></div>
      <section className="panel admin-section" aria-label="Danh sách đơn hàng">
        <div className="admin-toolbar">
          <label className="admin-search"><Search size={18} aria-hidden="true" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm mã đơn hoặc khách hàng" aria-label="Tìm đơn hàng" /></label>
          <label className="sort-select">Trạng thái <select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">Tất cả</option>{Object.entries(orderStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        </div>
        <OrderTable orders={filtered} onArchive={onArchive} busy={busy} />
      </section>
    </>
  );
}

function AdminOrderDetail({ order, onSaved, onArchive, archiving }: { order: AdminOrder; onSaved: () => Promise<void>; onArchive: () => void; archiving: boolean }) {
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState(false);
  const options = orderTransitions[order.status];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!status || busy) return;
    if (status === 'cancelled' && !window.confirm('Hủy đơn này và trả số lượng sản phẩm về kho?')) return;
    setBusy(true);
    setError('');
    setUpdated(false);
    try {
      await api(`/admin/orders/${order.id}`, 'PATCH', { status, currentStatus: order.status });
      await onSaved();
      setStatus('');
      setUpdated(true);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <a className="text-link back-link" href={paths.adminOrders}><ArrowLeft size={16} aria-hidden="true" /> Danh sách đơn hàng</a>
      <div className="admin-heading admin-heading--split">
        <div><h1>Đơn hàng {order.id}</h1><p>{orderDate.format(new Date(order.placedAt))}</p></div>
        <OrderStatusBadge status={order.status} />
      </div>
      <div className="purchase-grid">
        <section className="panel order-products">
          <h2>Sản phẩm đã đặt</h2>
          <ul className="summary-items">{order.items.map((item) => <li key={item.productId}><span>{item.name} × {item.quantity}</span><strong>{formatAmount(item.unitPrice * item.quantity)}</strong></li>)}</ul>
          <PriceBreakdown {...order.totals} />
          <p className="muted">{order.paymentLabel} · {order.paymentResult}</p>
        </section>
        <section className="panel order-details">
          <h2>Người nhận</h2>
          <address><strong>{order.customer.name}</strong><span>{order.accountEmail}</span><span>{order.customer.phone}</span><span>{order.customer.address}, {order.customer.city}</span></address>
          {options.length > 0 && <form className="admin-status-form" onSubmit={submit}>
            <label>Cập nhật trạng thái<select value={status} onChange={(event) => setStatus(event.target.value as OrderStatus | '')} required>
              <option value="">Chọn trạng thái</option>{options.map((value) => <option key={value} value={value}>{orderStatuses[value]}</option>)}
            </select></label>
            <button className="button button-primary" disabled={busy || !status}>{busy ? 'Đang cập nhật…' : 'Cập nhật'}</button>
          </form>}
          <button type="button" className="button button-danger" onClick={onArchive} disabled={archiving || busy || order.status === 'shipping'}>Lưu trữ đơn</button>
          {updated && <p className="admin-message" role="status">Đã cập nhật trạng thái đơn.</p>}
          {error && <p className="form-error" role="alert">{error}</p>}
        </section>
      </div>
    </>
  );
}

function CustomerDirectory({ accounts, currentId, busy, onRemove }: { accounts: AdminCustomer[]; currentId: string; busy: boolean; onRemove: (account: AdminCustomer) => void }) {
  const [search, setSearch] = useState('');
  const filtered = accounts.filter((account) => normalizeSearch(`${account.name} ${account.email} ${account.username}`).includes(normalizeSearch(search)));
  return (
    <>
      <div className="admin-heading"><h1>Quản lý người dùng</h1><p>{accounts.length} tài khoản</p></div>
      <section className="panel admin-section" aria-label="Danh sách người dùng">
        <div className="admin-toolbar"><label className="admin-search"><Search size={18} aria-hidden="true" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm tên, tên đăng nhập hoặc email" aria-label="Tìm người dùng" /></label></div>
        {filtered.length ? <TableRegion label="Bảng người dùng">
          <table className="admin-table">
            <thead><tr><th scope="col">Họ và tên</th><th scope="col">Email</th><th scope="col">Tên đăng nhập</th><th scope="col">Vai trò</th><th scope="col">Thao tác</th></tr></thead>
            <tbody>{filtered.map((account) => (
              <tr key={account.id}>
                <td><strong>{account.name}</strong></td><td>{account.email}</td><td>{account.username}</td>
                <td>{account.role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}</td>
                <td><div className="reference-row-actions">
                  <a className="button button-warning" href={`${paths.adminCustomers}/${account.id}`}>Sửa</a>
                  <button type="button" className="button button-danger" disabled={busy || account.id === currentId} onClick={() => onRemove(account)} aria-label={`Xóa tài khoản ${account.username}`}>Xóa</button>
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        </TableRegion> : <p className="admin-empty" role="status">Không có người dùng phù hợp.</p>}
      </section>
    </>
  );
}
