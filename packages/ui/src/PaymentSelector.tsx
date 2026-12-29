import { useId } from 'react';
import type { LucideIcon } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';

interface PaymentChoice {
  id: string;
  label: string;
  icon: LucideIcon;
}

interface PaymentSelectorProps<Option extends PaymentChoice> {
  options: Option[];
  selected: Option;
  onChange: (option: Option) => void;
  notice?: string;
  simulation?: { amount: number; walletBalance: number | null; cashNotice: string; merchant: string; reference: string };
}

const money = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export function readPaymentEvidence(form: FormData, method: string): { transferAmount?: number; transferReference?: string; testCard?: 'approved' | 'declined' } {
  if (method === 'bank') return {
    transferAmount: Number(form.get('transferAmount')),
    transferReference: String(form.get('transferReference') ?? '').trim(),
  };
  if (method === 'card') {
    const testCard = form.get('testCard');
    if (testCard === 'approved' || testCard === 'declined') return { testCard };
  }
  return {};
}

export function PaymentSelector<Option extends PaymentChoice>({ options, selected, onChange, notice, simulation }: PaymentSelectorProps<Option>) {
  const groupName = useId();

  return (
    <fieldset className="payment-options">
      <legend>Phương thức thanh toán</legend>
      {options.map((option) => (
        <label key={option.id} className={`payment-option${selected.id === option.id ? ' is-selected' : ''}`}>
          <option.icon size={19} aria-hidden="true" />
          <span>{option.label}</span>
          <input name={groupName} type="radio" value={option.id} checked={selected.id === option.id} onChange={() => onChange(option)} />
        </label>
      ))}
      {simulation && <div className="payment-proof" key={selected.id}>
        {selected.id === 'bank' && (simulation.amount > 0 ? (
          <div className="bank-qr">
            <figure>
              <QRCodeCanvas size={176} marginSize={4} level="M" title="Mã QR chuyển khoản thử nghiệm"
                data-payment-qr="demo" role="img" aria-label="Mã QR chuyển khoản thử nghiệm"
                value={['CHUYỂN KHOẢN DEMO', simulation.merchant, `Số tiền: ${simulation.amount} VND`, `Mã tham chiếu: ${simulation.reference}`].join('\n')} />
              <figcaption>Quét bằng camera để xem số tiền và mã tham chiếu.</figcaption>
            </figure>
            <div className="bank-qr-fields">
              <label>Số tiền đã chuyển thử nghiệm
                <input type="number" name="transferAmount" min="0" step="1" inputMode="numeric" key={simulation.amount} defaultValue={simulation.amount} required />
              </label>
              <label>Mã tham chiếu thử nghiệm
                <input type="text" name="transferReference" autoComplete="off" maxLength={64} defaultValue={simulation.reference} key={simulation.reference} required />
              </label>
            </div>
          </div>
        ) : <p>Mã QR sẽ hiện khi có số tiền thanh toán.</p>)}
        {selected.id === 'card' && <label>Kết quả thẻ thử nghiệm
          <select name="testCard" defaultValue="approved">
            <option value="approved">Thẻ thử nghiệm hợp lệ</option>
            <option value="declined">Thẻ thử nghiệm bị từ chối</option>
          </select>
        </label>}
        {selected.id === 'wallet' && <p>Số dư ví thử nghiệm <strong>{simulation.walletBalance === null ? 'Chưa tải được' : money.format(simulation.walletBalance)}</strong></p>}
        {selected.id === 'cash' && <p>{simulation.cashNotice}</p>}
      </div>}
      {notice && <p>{notice}</p>}
    </fieldset>
  );
}
