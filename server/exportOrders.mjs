import ExcelJS from 'exceljs';
import { policy } from './database.mjs';

export async function exportOrders(orders) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Mạnh store';
  const summary = workbook.addWorksheet('Đơn hàng');
  summary.columns = [
    { header: 'Mã đơn', key: 'id', width: 23 },
    { header: 'Ngày đặt', key: 'date', width: 23 },
    { header: 'Người nhận', key: 'name', width: 26 },
    { header: 'Email tài khoản', key: 'email', width: 32 },
    { header: 'Trạng thái', key: 'status', width: 21 },
    { header: 'Tiền hàng', key: 'subtotal', width: 17 },
    { header: 'Phí giao hàng', key: 'shipping', width: 17 },
    { header: 'Tổng tiền', key: 'total', width: 17 },
    { header: 'Thanh toán', key: 'payment', width: 28 },
    { header: 'Tên đăng nhập', key: 'username', width: 24 },
  ];
  const details = workbook.addWorksheet('Chi tiết sản phẩm');
  details.columns = [
    { header: 'Mã đơn', key: 'id', width: 23 },
    { header: 'Sản phẩm', key: 'product', width: 36 },
    { header: 'Số lượng', key: 'quantity', width: 13 },
    { header: 'Đơn giá', key: 'unitPrice', width: 17 },
    { header: 'Thành tiền', key: 'total', width: 17 },
  ];
  const dates = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });

  for (const order of orders) {
    summary.addRow({
      id: order.id, date: dates.format(new Date(order.placedAt)), name: order.customer.name,
      email: order.accountEmail, username: order.accountUsername, status: policy.statuses[order.status],
      payment: order.paymentLabel, ...order.totals,
    });
    for (const item of order.items) {
      details.addRow({ id: order.id, product: item.name, quantity: item.quantity, unitPrice: item.unitPrice, total: item.quantity * item.unitPrice });
    }
  }

  for (const sheet of [summary, details]) {
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sheet.columns.length } };
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF28374B' } };
  }
  for (const key of ['subtotal', 'shipping', 'total']) summary.getColumn(key).numFmt = '#,##0 "₫"';
  for (const key of ['unitPrice', 'total']) details.getColumn(key).numFmt = '#,##0 "₫"';
  return workbook.xlsx.writeBuffer();
}
