import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, ClipboardList, LogOut, UserRound } from 'lucide-react';
import { Brand } from '../../components/Header';
import { api, errorText, type Account } from '../../store/api';
import { paths } from '../../store/routes';

interface AuthPageProps {
  mode: 'login' | 'register' | 'admin';
  next: string;
  onAuthenticated: (user: Account, next: string) => void;
}

export function AuthPage({ mode, next, onAuthenticated }: AuthPageProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const registering = mode === 'register';
  const admin = mode === 'admin';
  const title = registering ? 'Tạo tài khoản' : admin ? 'Đăng nhập quản trị' : 'Đăng nhập';
  const nextQuery = next === paths.account ? '' : `?${new URLSearchParams({ tiep: next })}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    if (registering && fields.get('password') !== fields.get('confirmPassword')) {
      setError('Mật khẩu nhập lại không khớp.');
      event.currentTarget.querySelector<HTMLInputElement>('#confirm-password')?.focus();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { user } = await api<{ user: Account }>(registering ? '/register' : '/login', 'POST', {
        name: fields.get('name'),
        email: fields.get('email'),
        username: registering ? fields.get('username') : undefined,
        password: fields.get('password'),
        portal: admin ? 'admin' : 'shop',
      });
      onAuthenticated(user, next);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-layout reference-auth" id="main-content">
      <div className={`reference-auth-card${registering ? ' auth-register' : ''}`}>
        <div className="auth-body">
          <form className="auth-form" onSubmit={submit}>
            <a className="text-link back-link" href={paths.home}><ArrowLeft size={16} aria-hidden="true" /> Cửa hàng</a>
            <h1>{title}</h1>
            {admin && <p>Dành cho tài khoản quản trị của Mạnh store.</p>}
            {registering && <label>Họ và tên<input name="name" required autoComplete="name" minLength={2} maxLength={100} /></label>}
            {registering && <label>Tên đăng nhập<input name="username" required autoComplete="username" minLength={3} maxLength={32} pattern="[a-zA-Z0-9_.\-]+" /></label>}
            <label>{registering ? 'Email' : 'Email hoặc tên đăng nhập'}<input name="email" type={registering ? 'email' : 'text'} autoComplete={registering ? 'email' : 'username'} required maxLength={160} /></label>
            <label>Mật khẩu<input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} required minLength={registering ? 10 : undefined} maxLength={128} /></label>
            {registering && <small>Dùng ít nhất 10 ký tự.</small>}
            {registering && <label>Nhập lại mật khẩu<input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" required maxLength={128} /></label>}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary wide-button" disabled={busy}>{busy ? 'Đang xử lý…' : title} <ArrowRight size={18} aria-hidden="true" /></button>
          </form>
        </div>
        <div className="auth-side">
          <Brand />
          <h2>{admin ? 'Quản lý cửa hàng' : registering ? 'Chào mừng trở lại' : 'Chào bạn!'}</h2>
          <p>{admin ? 'Sản phẩm, đơn hàng và tài khoản cùng một bảng quản trị.' : registering ? 'Đăng nhập để tiếp tục mua sắm và theo dõi đơn hàng.' : 'Tạo tài khoản để mua sắm và lưu lịch sử đơn hàng.'}</p>
          {!admin && <a className="button auth-switch" href={(registering ? paths.login : paths.register) + nextQuery}>{registering ? 'Đăng nhập' : 'Đăng ký'}</a>}
        </div>
      </div>
    </main>
  );
}

export function AccountPage({ user, onLogout }: { user: Account; onLogout: () => void }) {
  return (
    <div className="inner-page">
      <div className="page-heading"><h1>Tài khoản</h1></div>
      <div className="account-card panel">
        <div className="account-avatar"><UserRound size={28} aria-hidden="true" /></div>
        <div><h2>{user.name}</h2><p>@{user.username}</p><p>{user.email}</p></div>
        <div className="account-actions">
          <a className="button button-secondary" href={user.role === 'admin' ? paths.admin : paths.orders}><ClipboardList size={18} aria-hidden="true" /> {user.role === 'admin' ? 'Quản trị' : 'Đơn hàng'}</a>
          <button className="button button-secondary" onClick={onLogout}><LogOut size={18} aria-hidden="true" /> Đăng xuất</button>
        </div>
      </div>
    </div>
  );
}
