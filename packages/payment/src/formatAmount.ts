const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export function formatAmount(amount: number) {
  return currency.format(amount);
}

export function formatPaymentAmount(amount: number) {
  if (!Number.isSafeInteger(amount) || amount < 1) {
    throw new RangeError('Số tiền phải là số nguyên dương theo VND.');
  }

  return formatAmount(amount);
}
