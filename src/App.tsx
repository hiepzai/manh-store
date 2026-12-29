import { useCallback, useEffect, useState } from 'react';
import { PackageSearch, ShieldCheck, UserRound } from 'lucide-react';
import { EmptyState } from './components/EmptyState';
import { Brand, Header } from './components/Header';
import { Notification } from './components/Notification';
import { SkipLink } from './components/SkipLink';
import { AccountPage, AuthPage } from './features/account/AccountPages';
import { Admin } from './features/admin/Admin';
import { Cart } from './features/cart/Cart';
import type { Product } from './features/catalog/catalog';
import { Catalog, Home, ProductDetail } from './features/catalog/Storefront';
import { Checkout } from './features/checkout/Checkout';
import { AboutPage, BlogPage } from './features/content/StorePages';
import type { Customer, Order } from './features/orders/orderModel';
import { OrderDetail, Orders } from './features/orders/Orders';
import { paymentOptions, type PaymentOption } from './paymentOptions';
import { api, ApiError, errorText, type Account } from './store/api';
import { loginPath, paths } from './store/routes';
import { useShop } from './store/useShop';

const allowedReturnPaths = new Set<string>([paths.account, paths.checkout, paths.orders]);

export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  const [notice, setNotice] = useState<{ message: string; error?: boolean } | null>(null);
  const [catalog, setCatalog] = useState<{ products: Product[]; waiting: boolean; error: string }>({ products: [], waiting: true, error: '' });
  const [user, setUser] = useState<Account | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [userOrders, setUserOrders] = useState<{ owner: string; orders: Order[]; error: string } | null>(null);
  const [latestOrderId, setLatestOrderId] = useState('');
  const dismissNotice = useCallback(() => setNotice(null), []);
  const [path, queryString] = (hash || paths.home).split('?');
  const params = new URLSearchParams(queryString);
  const query = params.get('tim')?.trim() ?? '';
  const intendedPath = params.get('tiep') ?? '';
  const returnPath = allowedReturnPaths.has(intendedPath) ? intendedPath : paths.account;
  const customerId = user?.role === 'customer' ? user.id : '';
  const shop = useShop(catalog.products, customerId);
  const onOrdersPage = path === paths.orders || path.startsWith(paths.orders + '/');
  const onAdminPage = path === paths.admin || path.startsWith(paths.admin + '/');

  useEffect(() => {
    function updateHash() { setHash(window.location.hash); }
    window.addEventListener('hashchange', updateHash);
    return () => window.removeEventListener('hashchange', updateHash);
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [hash]);

  const loadProducts = useCallback(async () => {
    try {
      const { products } = await api<{ products: Product[] }>('/products');
      setCatalog({ products, waiting: false, error: '' });
    } catch (error) {
      setCatalog((current) => ({ ...current, waiting: false, error: errorText(error) }));
    }
  }, []);

  useEffect(() => {
    if (!onAdminPage) void loadProducts();
  }, [onAdminPage, loadProducts]);

  useEffect(() => {
    let current = true;
    void api<{ user: Account | null }>('/session')
      .then(({ user }) => { if (current) setUser(user); })
      .catch((error) => { if (current) setNotice({ message: errorText(error), error: true }); })
      .finally(() => { if (current) setSessionLoading(false); });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    if (!customerId || !onOrdersPage) return;
    let current = true;
    void api<{ orders: Order[] }>('/orders')
      .then(({ orders }) => { if (current) setUserOrders({ owner: customerId, orders, error: '' }); })
      .catch((error) => { if (current) setUserOrders({ owner: customerId, orders: [], error: errorText(error) }); });
    return () => { current = false; };
  }, [customerId, onOrdersPage, path]);

  function showError(failure: unknown) { setNotice({ message: errorText(failure), error: true }); }

  async function add(product: Product, quantity = 1) {
    try {
      await shop.changeQuantity(product, quantity);
      setNotice({ message: `Đã thêm ${product.name} vào giỏ hàng.` });
    } catch (failure) {
      showError(failure);
    }
  }

  function onAuthenticated(account: Account, next: string) {
    setUser(account);
    dismissNotice();
    setLatestOrderId('');
    window.location.hash = account.role === 'admin' ? paths.admin : next;
  }

  async function logout() {
    try {
      await api('/logout', 'POST', {});
      setUser(null);
      setUserOrders(null);
      setLatestOrderId('');
      dismissNotice();
      window.location.hash = paths.home;
    } catch (error) {
      showError(error);
    }
  }

  async function placeOrder(customer: Customer, method: PaymentOption, requestId: string) {
    const cart = shop.items.map(({ product, quantity }) => ({ id: product.id, quantity, unitPrice: product.price }));
    try {
      const { order } = await api<{ order: Order }>('/orders', 'POST', { cart, customer, payment: method.id, requestId });
      setLatestOrderId(order.id);
      setUserOrders((current) => ({
        owner: customerId,
        orders: [order, ...(current?.owner === customerId ? current.orders.filter((item) => item.id !== order.id) : [])],
        error: '',
      }));
      dismissNotice();
      try {
        await shop.refresh();
      } catch (error) {
        showError(error);
      }
      void loadProducts();
      return order;
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) await loadProducts();
      throw error;
    }
  }

  function signInTo(next: string) {
    return <div className="inner-page"><EmptyState icon={UserRound} title="Đăng nhập tài khoản mua sắm" description="Dùng tài khoản của bạn để đặt hàng hoặc xem đơn đã đặt." href={user?.role === 'admin' ? paths.account : loginPath(next)} action={user?.role === 'admin' ? 'Đến tài khoản' : 'Đăng nhập'} /></div>;
  }

  function renderShop() {
    if (path === paths.blog) return <BlogPage />;
    if (path === paths.about) return <AboutPage />;
    if (path === paths.account) {
      if (sessionLoading) return <div className="inner-page"><p role="status">Đang tải tài khoản…</p></div>;
      return user ? <AccountPage user={user} onLogout={() => void logout()} /> : signInTo(paths.account);
    }
    if (onOrdersPage) {
      if (sessionLoading) return <div className="inner-page"><p role="status">Đang tải tài khoản…</p></div>;
      if (!customerId) return signInTo(paths.orders);
      if (!userOrders || userOrders.owner !== customerId) return <div className="inner-page"><p role="status">Đang tải đơn hàng…</p></div>;
      if (userOrders.error) return <div className="inner-page"><p className="form-error" role="alert">{userOrders.error}</p></div>;
      if (path === paths.orders) return <Orders orders={userOrders.orders} />;
      const order = userOrders.orders.find(({ id }) => id === path.slice(paths.orders.length + 1));
      if (order) return <OrderDetail order={order} justPlaced={order.id === latestOrderId} />;
      return <div className="inner-page"><EmptyState icon={PackageSearch} title="Không tìm thấy đơn hàng" href={paths.orders} action="Đơn hàng của bạn" /></div>;
    }
    if (catalog.waiting) return <div className="inner-page"><p role="status">Đang tải cửa hàng…</p></div>;
    if (catalog.error && !catalog.products.length) return <div className="inner-page"><p className="form-error" role="alert">{catalog.error}</p><button className="button button-secondary" onClick={() => void loadProducts()}>Thử lại</button></div>;
    if (path === paths.cart || path === paths.checkout) {
      if (shop.waiting) return <div className="inner-page"><p role="status">Đang tải giỏ hàng…</p></div>;
      if (shop.error) return <div className="inner-page"><p className="form-error" role="alert">{shop.error}</p><button className="button button-secondary" onClick={shop.retry}>Thử lại</button></div>;
    }
    if (path === paths.home || path === '#cua-hang') return <Home products={catalog.products} onAdd={add} />;
    if (path === paths.catalog) return <Catalog products={catalog.products} category={params.get('loai') ?? ''} query={query} onAdd={add} />;
    if (path.startsWith(paths.catalog + '/')) {
      const product = catalog.products.find(({ id }) => id === path.slice(paths.catalog.length + 1));
      if (product) {
        const inCart = shop.items.find((item) => item.product.id === product.id)?.quantity ?? 0;
        return <ProductDetail key={product.id} products={catalog.products} product={product} onAdd={add} inCart={inCart} />;
      }
    }
    if (path === paths.cart) {
      return <Cart items={shop.items} onQuantityChange={(product, difference) => { void shop.changeQuantity(product, difference).catch(showError); }} onRemove={(product) => { void shop.remove(product).catch(showError); }} />;
    }
    if (path === paths.checkout) {
      if (sessionLoading) return <div className="inner-page"><p role="status">Đang tải tài khoản…</p></div>;
      if (!customerId) return signInTo(paths.checkout);
      return <Checkout items={shop.items} methods={paymentOptions} defaultName={user?.name ?? ''} onPlaceOrder={placeOrder} />;
    }
    return <div className="inner-page"><EmptyState icon={PackageSearch} title="Không tìm thấy trang" href={paths.home} action="Về trang chủ" /></div>;
  }

  if (onAdminPage || path === paths.login || path === paths.register) {
    let content;
    if (sessionLoading) content = <main className="inner-page"><p role="status">Đang tải tài khoản…</p></main>;
    else if (onAdminPage && user?.role === 'admin') content = <Admin key={user.id} path={path} user={user} onLogout={() => void logout()} />;
    else if (onAdminPage && user) content = (
      <main className="inner-page">
        <EmptyState icon={ShieldCheck} title="Khu vực dành cho quản trị viên" description="Đăng xuất khỏi tài khoản mua sắm để đăng nhập bằng tài khoản quản trị." href={paths.account} action="Về tài khoản" />
      </main>
    );
    else if (user) content = <main className="page-width"><AccountPage user={user} onLogout={() => void logout()} /></main>;
    else content = <AuthPage key={path} mode={onAdminPage ? 'admin' : path === paths.register ? 'register' : 'login'} next={onAdminPage ? paths.admin : returnPath} onAuthenticated={onAuthenticated} />;
    return <>{content}<Notification notice={notice} onClose={dismissNotice} /></>;
  }

  return (
    <>
      <SkipLink />
      <Header count={shop.items.reduce((sum, item) => sum + item.quantity, 0)} path={path} query={query} user={user} products={catalog.products} onLogout={() => void logout()} />
      <main className="main-content" id="main-content" tabIndex={-1}>{renderShop()}</main>
      <footer className="site-footer reference-footer">
        <div className="page-width footer-inner">
          <div><Brand /><p>Thiết bị công nghệ cho công việc, học tập và giải trí.</p></div>
          <nav aria-label="Mua sắm"><a href={paths.home}>Trang chủ</a><a href={paths.catalog}>Cửa hàng</a><a href={paths.blog}>Blog</a></nav>
          <nav aria-label="Hỗ trợ"><a href={paths.about}>Giới thiệu</a><a href={paths.orders}>Đơn hàng</a><a href={paths.account}>Tài khoản</a><a href={paths.admin}>Quản trị</a></nav>
        </div>
      </footer>
      <Notification notice={notice} onClose={dismissNotice} />
    </>
  );
}
