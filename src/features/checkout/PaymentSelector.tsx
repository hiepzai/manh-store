import { useId } from 'react';
import type { PaymentOption } from '../../paymentOptions';

interface PaymentSelectorProps {
  options: PaymentOption[];
  selected: PaymentOption;
  onChange: (option: PaymentOption) => void;
}

export function PaymentSelector({ options, selected, onChange }: PaymentSelectorProps) {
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
      <p>Giao dịch được mô phỏng. Cửa hàng không thu tiền.</p>
    </fieldset>
  );
}
