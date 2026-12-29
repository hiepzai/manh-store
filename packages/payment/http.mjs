import { createServer } from 'node:http';
import { collectCash, PaymentDeclined, paymentMethods, paymentStatusLabels, processPayment, reversePayment } from '@cop-store/payment';

function respond(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

async function handle(request, response) {
  const path = request.url;
  if (!['/payments', '/payments/reverse', '/payments/collect-cash'].includes(path)) {
    return respond(response, 404, { error: 'Không tìm thấy đường dẫn.' });
  }
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return respond(response, 405, { error: 'Dùng POST để yêu cầu thanh toán.' });
  }
  if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    return respond(response, 415, { error: 'Gửi dữ liệu dạng JSON.' });
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 4096) {
      request.resume();
      return respond(response, 413, { error: 'Yêu cầu quá lớn.' });
    }
    chunks.push(chunk);
  }
  let input;
  try {
    input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return respond(response, 400, { error: 'JSON không hợp lệ.' });
  }

  try {
    const { method, amount, transferAmount, transferReference, requestId, testCard, walletBalance, transaction } = input ?? {};
    if (path !== '/payments') {
      if (!transaction || typeof transaction.id !== 'string' || !Object.hasOwn(paymentMethods, transaction.method)
        || !Object.hasOwn(paymentStatusLabels, transaction.status) || !Number.isSafeInteger(transaction.amount) || transaction.amount <= 0) {
        return respond(response, 400, { error: 'Giao dịch không hợp lệ.' });
      }
      if (path === '/payments/collect-cash') {
        if (transaction.method !== 'cash' || !['awaiting_cash', 'paid'].includes(transaction.status)) {
          return respond(response, 409, { error: 'Giao dịch này không thể thu tiền mặt.' });
        }
        return respond(response, 200, { transaction: collectCash(transaction) });
      }
      return respond(response, 200, { transaction: reversePayment(transaction, walletBalance) });
    }
    if (typeof method !== 'string' || !Object.hasOwn(paymentMethods, method)) {
      return respond(response, 400, { error: 'Phương thức thanh toán không hợp lệ.' });
    }
    if (testCard !== undefined && testCard !== 'approved' && testCard !== 'declined') {
      return respond(response, 400, { error: 'Thẻ thử nghiệm không hợp lệ.' });
    }
    if (transferReference !== undefined && (typeof transferReference !== 'string' || typeof requestId !== 'string' || transferReference.length > 64 || requestId.length > 64)) {
      return respond(response, 400, { error: 'Mã tham chiếu chuyển khoản không hợp lệ.' });
    }
    const payment = processPayment(method, amount, { transferAmount, transferReference, requestId, testCard }, walletBalance);
    return respond(response, 200, { method, amount, result: payment.message, transaction: payment });
  } catch (error) {
    if (error instanceof PaymentDeclined) return respond(response, 402, { error: error.message });
    if (error instanceof RangeError) return respond(response, 400, { error: error.message });
    throw error;
  }
}

const port = Number(process.env.PAYMENT_PORT ?? 8787);
createServer((request, response) => {
  void handle(request, response).catch((error) => {
    console.error('Lỗi dịch vụ thanh toán', error);
    if (response.headersSent) response.destroy();
    else respond(response, 500, { error: 'Dịch vụ thanh toán gặp lỗi.' });
  });
}).listen(port, '127.0.0.1', () => {
  console.log(`Dịch vụ thanh toán mô phỏng chạy tại http://127.0.0.1:${port}/payments`);
});
