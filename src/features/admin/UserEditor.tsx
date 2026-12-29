import { useState, type FormEvent } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import { api, errorText, type AdminCustomer } from '../../store/api';
import { paths } from '../../store/routes';

export function UserEditor({ account, currentId, onSaved }: { account: AdminCustomer; currentId: string; onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await api(`/admin/users/${account.id}`, 'PATCH', {
        name: values.get('name'), email: values.get('email'), role: values.get('role') ?? account.role,
      });
      onSaved();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <a className="text-link back-link" href={paths.adminCustomers}><ArrowLeft size={16} aria-hidden="true" /> Danh sách người dùng</a>
      <div className="admin-heading"><h1>Chỉnh sửa người dùng</h1><p>@{account.username}</p></div>
      <form className="panel admin-editor" onSubmit={save}>
        <div className="form-grid">
          <label>Họ và tên<input name="name" defaultValue={account.name} required minLength={2} maxLength={100} /></label>
          <label>Email<input name="email" type="email" defaultValue={account.email} required maxLength={160} /></label>
          <label>Vai trò<select name="role" defaultValue={account.role} disabled={account.id === currentId}>
            <option value="customer">Khách hàng</option><option value="admin">Quản trị viên</option>
          </select></label>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="editor-actions">
          <a className="button button-secondary" href={paths.adminCustomers}>Quay lại</a>
          <button className="button button-primary" disabled={busy}><Save size={17} aria-hidden="true" /> {busy ? 'Đang lưu…' : 'Cập nhật'}</button>
        </div>
      </form>
    </>
  );
}
