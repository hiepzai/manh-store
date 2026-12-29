import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BankPayment, CashPayment, WalletPayment, collectCash, PaymentDeclined, processPayment, reversePayment } from '@cop-store/payment';

const scenarios = [
  [CashPayment, 'Thu 500.000 ₫ tiền mặt khi nhận hàng (mô phỏng).'],
  [BankPayment, 'Đã xác nhận chuyển khoản 500.000 ₫ (mô phỏng).'],
  [WalletPayment, 'Đã trừ 500.000 ₫ qua ví điện tử (mô phỏng).'],
];

for (const [Payment, expected] of scenarios) {
  test(`${Payment.name} trả kết quả qua pay(amount)`, () => {
    assert.equal(new Payment().pay(500_000), expected);
  });

  test(`${Payment.name} từ chối số tiền không hợp lệ`, () => {
    const payment = new Payment();
    for (const invalid of [0, -1, 1.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1]) {
      assert.throws(() => payment.pay(invalid), RangeError);
    }
  });
}

test('giao dịch thử nghiệm kiểm tra chứng từ và số dư', () => {
  assert.throws(() => processPayment('bank', 100_000, { transferAmount: 99_000 }), PaymentDeclined);
  assert.throws(() => processPayment('bank', 100_000, { requestId: 'demo-qr', transferAmount: 100_000, transferReference: 'sai-ma' }), PaymentDeclined);
  const bank = processPayment('bank', 100_000, { requestId: 'demo-qr', transferAmount: 100_000, transferReference: 'DEMO-QR' });
  assert.equal(bank.transferReference, 'DEMO-QR');
  assert.throws(() => processPayment('card', 100_000, { testCard: 'declined' }), PaymentDeclined);
  assert.throws(() => processPayment('wallet', 100_000, {}, 99_000), PaymentDeclined);
  const wallet = processPayment('wallet', 100_000, {}, 300_000);
  assert.equal(wallet.status, 'paid');
  assert.equal(wallet.balanceAfter, 200_000);
  assert.equal(reversePayment(wallet, 200_000).balanceAfter, 300_000);
  const cash = processPayment('cash', 100_000);
  assert.equal(cash.status, 'awaiting_cash');
  assert.equal(collectCash(cash).status, 'paid');
  assert.equal(reversePayment(cash).status, 'voided');
});
