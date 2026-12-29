import { ChevronDown, LogOut, Menu, ShoppingCart, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import storeMark from '../assets/manh-store-mark.png';
import { categories, type Product } from '../features/catalog/catalog';
import type { Account } from '../store/api';
import { paths } from '../store/routes';
import { SearchBar } from './SearchBar';

export function Brand({ admin = false }: { admin?: boolean }) {
  return (
    <a className="brand" href={admin ? paths.admin : paths.home} aria-label={admin ? 'Mạnh store, tổng quan quản trị' : 'Mạnh store, trang chủ'}>
      <img className="brand-icon" src={storeMark} width={40} height={40} alt="" />
      <span>Mạnh<span className="brand-store"> store</span></span>
    </a>
  );
}

function NavMenu({ label, children, className = '' }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <details className={`reference-menu ${className}`} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
    }} onKeyDown={(event) => {
      if (event.key === 'Escape' && event.currentTarget.open) {
        event.currentTarget.open = false;
        event.currentTarget.querySelector('summary')?.focus();
      }
    }} onClick={(event) => {
      if (event.target instanceof Element && event.target.closest('.reference-menu-items a, .reference-menu-items button')) {
        event.currentTarget.open = false;
      }
    }}>
      <summary>{label}<ChevronDown size={15} aria-hidden="true" /></summary>
      <div className="reference-menu-items">{children}</div>
    </details>
  );
}

interface HeaderProps {
  count: number;
  path: string;
  query: string;
  user: Account | null;
  products: Product[];
  onLogout: () => void;
}

export function Header({ count, path, query, user, products, onLogout }: HeaderProps) {
  function current(route: string) { return path === route || path.startsWith(route + '/'); }

  return (
    <header className="site-header reference-header">
      <div className="header-inner page-width">
        <Brand />
        <details className="reference-mobile-navigation">
          <summary aria-label="Mở điều hướng"><Menu size={23} aria-hidden="true" /></summary>
          <div className="reference-menu-items" onClick={(event) => {
            if (event.target instanceof Element && event.target.closest('a')) event.currentTarget.parentElement?.removeAttribute('open');
          }}>
            <a href={paths.home}>Trang chủ</a><a href={paths.catalog}>Cửa hàng</a><a href={paths.blog}>Blog</a><a href={paths.about}>Giới thiệu</a>
            {user?.role === 'admin' && <a href={paths.admin}>Quản trị</a>}
          </div>
        </details>
        <nav className="main-nav" aria-label="Điều hướng chính">
          <a href={paths.home} aria-current={path === paths.home ? 'page' : undefined}>Trang chủ</a>
          <NavMenu label="Cửa hàng">
            <a href={paths.catalog} aria-current={current(paths.catalog) ? 'page' : undefined}>Tất cả sản phẩm</a>
            {Object.entries(categories).map(([id, category]) => <a key={id} href={`${paths.catalog}?loai=${id}`}>{category.name}</a>)}
          </NavMenu>
          <a href={paths.blog} aria-current={current(paths.blog) ? 'page' : undefined}>Blog</a>
          <a href={paths.about} aria-current={current(paths.about) ? 'page' : undefined}>Giới thiệu</a>
          {user?.role === 'admin' && (
            <NavMenu label="Quản trị">
              <a href={paths.admin}>Tổng quan</a>
              <a href={paths.adminProducts}>Quản lý sản phẩm</a>
              <a href={paths.adminOrders}>Quản lý đơn hàng</a>
              <a href={paths.adminCustomers}>Quản lý người dùng</a>
            </NavMenu>
          )}
        </nav>
        <SearchBar key={query} initialValue={query} products={products} />
        <div className="header-actions">
          <NavMenu className="reference-account" label={<><UserRound size={20} aria-hidden="true" /><span className="account-label">{user ? user.username : 'Tài khoản'}</span></>}>
            {user ? (
              <>
                <a href={paths.account}>Hồ sơ</a>
                <a href={user.role === 'admin' ? paths.adminOrders : paths.orders}>Đơn hàng</a>
                <button type="button" onClick={onLogout}><LogOut size={16} aria-hidden="true" /> Đăng xuất</button>
              </>
            ) : <><a href={paths.login}>Đăng nhập</a><a href={paths.register}>Đăng ký</a></>}
          </NavMenu>
          <a className="cart-link" href={paths.cart} aria-current={path === paths.cart ? 'page' : undefined} aria-label={`Giỏ hàng, ${count} sản phẩm`}>
            <ShoppingCart size={21} aria-hidden="true" /><span className="cart-count" aria-hidden="true">{count}</span>
          </a>
        </div>
      </div>
    </header>
  );
}
