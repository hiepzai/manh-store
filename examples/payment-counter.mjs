import { BankPayment, CashPayment, WalletPayment } from '@cop-store/payment';

const methods = new Map([
  ['cash', new CashPayment()],
  ['bank', new BankPayment()],
  ['wallet', new WalletPayment()],
]);

const [method = 'wallet', amount = '500000'] = process.argv.slice(2);
const payment = methods.get(method);

if (!payment) {
  console.error('Cách dùng: npm run demo:payment -- cash|bank|wallet <số tiền VND>');
  process.exitCode = 1;
} else {
  try {
    console.log('Quầy thanh toán trên Terminal');
    console.log(payment.pay(Number(amount)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
