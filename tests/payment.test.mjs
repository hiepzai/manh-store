import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BankPayment, CashPayment, WalletPayment } from '@cop-store/payment';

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
