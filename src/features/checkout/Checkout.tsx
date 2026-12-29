import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, ShoppingBag } from 'lucide-react';
import { EmptyState, PaymentSelector, readPaymentEvidence } from '@cop-store/ui';
import type { PaymentEvidence } from '@cop-store/payment';
import type { PaymentOption } from '../../paymentOptions';
import { api } from '../../store/api';
import { orderPath, paths } from '../../store/routes';
import { cartTotals, type CartItem } from '../cart/cartModel';
import { OrderSummary } from '../cart/OrderSummary';
import type { Customer, Order } from '../orders/orderModel';

interface CheckoutProps {
  items: CartItem[];
  methods: PaymentOption[];
  defaultName: string;
  onPlaceOrder: (customer: Customer, method: PaymentOption, requestId: string, evidence: PaymentEvidence) => Promise<Order>;
}

interface ShippingField {
  name: keyof Customer;
  label: string;
  requiredMessage: string;
  autoComplete: string;
  maxLength: number;
  fullWidth?: boolean;
  placeholder?: string;
}

const shippingFields: ShippingField[] = [
  { name: 'name', label: 'Họ và tên', requiredMessage: 'Nhập họ và tên người nhận.', autoComplete: 'name', maxLength: 100 },
  { name: 'phone', label: 'Số điện thoại', requiredMessage: 'Nhập số điện thoại người nhận.', autoComplete: 'tel', maxLength: 22 },
  { name: 'address', label: 'Địa chỉ nhận hàng', requiredMessage: 'Nhập địa chỉ nhận hàng.', autoComplete: 'street-address', maxLength: 250, fullWidth: true, placeholder: 'Số nhà, đường, phường/xã' },
  { name: 'city', label: 'Tỉnh hoặc thành phố', requiredMessage: 'Nhập tỉnh hoặc thành phố.', autoComplete: 'address-level1', maxLength: 100, fullWidth: true },
];

type FieldErrors = Partial<Record<keyof Customer, string>>;

function validateField(field: ShippingField, rawValue: string) {
  const value = rawValue.trim();
  if (!value) return field.requiredMessage;
  if (value.length > field.maxLength) return `${field.label} tối đa ${field.maxLength} ký tự.`;
  if (field.name === 'phone' && !/^\+?\d{9,12}$/.test(value.replace(/[ ()-]/g, ''))) {
    return 'Nhập số điện thoại có 9–12 chữ số.';
  }
  return '';
}

export function Checkout({ items, methods, defaultName, onPlaceOrder }: CheckoutProps) {
  const [selected, setSelected] = useState(methods[0]);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [failedSubmissions, setFailedSubmissions] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const inFlight = useRef(false);
  const errorSummary = useRef<HTMLDivElement>(null);
  const formId = useId();
  const [requestId] = useState(() => crypto.randomUUID());
  const invalidFields = shippingFields.filter((field) => fieldErrors[field.name]);
  const totals = cartTotals(items);

  useEffect(() => {
    if (selected.id !== 'wallet') return;
    let current = true;
    void api<{ balance: number }>('/payment/wallet')
      .then(({ balance }) => { if (current) setWalletBalance(balance); })
      .catch(() => { if (current) setWalletBalance(null); });
    return () => { current = false; };
  }, [selected.id]);

  useEffect(() => {
    if (failedSubmissions) errorSummary.current?.focus();
  }, [failedSubmissions]);

  function checkField(field: ShippingField, value: string) {
    const message = validateField(field, value);
    setFieldErrors((current) => {
      if ((current[field.name] ?? '') === message) return current;
      const next = { ...current };
      if (message) next[field.name] = message;
      else delete next[field.name];
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;

    const form = new FormData(event.currentTarget);
    const customer = {
      name: String(form.get('name') ?? '').trim(),
      phone: String(form.get('phone') ?? '').trim(),
      address: String(form.get('address') ?? '').trim(),
      city: String(form.get('city') ?? '').trim(),
    };

    const errors: FieldErrors = {};
    for (const field of shippingFields) {
      const message = validateField(field, customer[field.name]);
      if (message) errors[field.name] = message;
    }
    setFieldErrors(errors);
    setError('');
    if (Object.keys(errors).length) {
      setFailedSubmissions((count) => count + 1);
      return;
    }

    inFlight.current = true;
    setSubmitting(true);
    try {
      const order = await onPlaceOrder(customer, selected, requestId, readPaymentEvidence(form, selected.id));
      window.location.hash = orderPath(order.id);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không thể lưu đơn hàng. Hãy thử lại.');
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="inner-page reference-checkout">
      <a className="text-link back-link" href={paths.cart}><ArrowLeft size={16} aria-hidden="true" /> Về giỏ hàng</a>
      <div className="page-heading reference-page-title"><h1>Thanh toán</h1></div>
      {!items.length ? (
        <EmptyState icon={ShoppingBag} title="Giỏ hàng đang trống" href={paths.catalog} action="Xem sản phẩm" />
      ) : (
        <form className="purchase-grid" onSubmit={submit} noValidate>
          <div className="checkout-fields">
            <section className="panel shipping-fields" aria-labelledby="shipping-title">
              <h2 id="shipping-title">Thông tin giao hàng</h2>
              {failedSubmissions > 0 && invalidFields.length > 0 && (
                <div className="checkout-errors" role="group" aria-labelledby={`${formId}-errors`} tabIndex={-1} ref={errorSummary}>
                  <h3 id={`${formId}-errors`}>Kiểm tra thông tin giao hàng</h3>
                  <ul>{invalidFields.map((field) => {
                    const id = `${formId}-${field.name}`;
                    return <li key={field.name}><a href={`#${id}`} onClick={(event) => {
                      event.preventDefault();
                      document.getElementById(id)?.focus();
                    }}>{fieldErrors[field.name]}</a></li>;
                  })}</ul>
                </div>
              )}
              <div className="form-grid">
                {shippingFields.map((field) => {
                  const id = `${formId}-${field.name}`;
                  const message = fieldErrors[field.name];
                  return (
                    <div className={`shipping-field${field.fullWidth ? ' full-field' : ''}`} key={field.name}>
                      <label htmlFor={id}>{field.label}</label>
                      <input id={id} name={field.name} type={field.name === 'phone' ? 'tel' : 'text'} required
                        autoComplete={field.autoComplete} maxLength={field.maxLength} placeholder={field.placeholder}
                        defaultValue={field.name === 'name' ? defaultName : undefined}
                        aria-invalid={message ? true : undefined} aria-describedby={message ? `${id}-error` : undefined}
                        onBlur={(event) => { if (event.currentTarget.value.trim() || message) checkField(field, event.currentTarget.value); }}
                        onChange={(event) => { if (message) checkField(field, event.currentTarget.value); }} />
                      {message && <small className="field-error" id={`${id}-error`}>{message}</small>}
                    </div>
                  );
                })}
              </div>
            </section>
            <div className="panel"><PaymentSelector options={methods} selected={selected} onChange={setSelected}
              simulation={{ amount: totals.total, walletBalance, cashNotice: 'Đơn chờ thu tiền mặt khi giao hàng.', merchant: 'Mạnh store', reference: requestId.toUpperCase() }}
              notice="Chỉ sử dụng dữ liệu thanh toán thử nghiệm." /></div>
          </div>
          <OrderSummary totals={totals} items={items}>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary wide-button" type="submit" disabled={submitting}>{submitting ? 'Đang đặt hàng…' : 'Đặt hàng'} <ArrowRight size={18} aria-hidden="true" /></button>
          </OrderSummary>
        </form>
      )}
    </div>
  );
}
