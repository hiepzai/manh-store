import { ArrowLeft, ArrowRight, CircleCheck, ClipboardList, Package, ReceiptText } from 'lucide-react';
import { formatAmount, paymentStatusLabels } from '@cop-store/payment';
import { EmptyState, StatusBadge } from '@cop-store/ui';
import { orderPath, paths, productPath } from '../../store/routes';
import { PriceBreakdown } from '../cart/OrderSummary';
import { orderDate, orderStatuses, type Order, type OrderStatus } from './orderModel';

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <StatusBadge status={status}>{orderStatuses[status]}</StatusBadge>;
}

export function OrderPayment({ order }: { order: Order }) {
  const transaction = order.paymentTransaction;
  return <>
    <p>{order.paymentLabel}</p>
    {transaction && <dl className="payment-record">
      <div><dt>Mã giao dịch</dt><dd>{transaction.id}</dd></div>
      <div><dt>Trạng thái</dt><dd>{paymentStatusLabels[transaction.status]}</dd></div>
      {transaction.transferReference && <div><dt>Mã tham chiếu chuyển khoản</dt><dd>{transaction.transferReference}</dd></div>}
      {transaction.balanceAfter !== undefined && <div><dt>Số dư ví sau giao dịch</dt><dd>{formatAmount(transaction.balanceAfter)}</dd></div>}
    </dl>}
    <p className="muted">{order.paymentResult}</p>
  </>;
}

export function Orders({ orders }: { orders: Order[] }) {
  return (
    <div className="inner-page">
      <div className="page-heading"><h1>Đơn hàng của bạn</h1><p>{orders.length} đơn hàng</p></div>
      {!orders.length ? (
        <EmptyState icon={Package} title="Bạn chưa có đơn hàng" description="Đơn đặt bằng tài khoản này sẽ xuất hiện tại đây." href={paths.catalog} action="Xem sản phẩm" />
      ) : (
        <ul className="order-list">
          {orders.map((order) => (
            <li key={order.id}>
              <a className="panel order-list-card" href={orderPath(order.id)}>
                <span className="category-icon"><ReceiptText size={21} aria-hidden="true" /></span>
                <span><strong>{order.id}</strong><small>{orderDate.format(new Date(order.placedAt))}</small></span>
                <OrderStatusBadge status={order.status} />
                <strong className="order-list-total">{formatAmount(order.totals.total)}</strong>
                <ArrowRight size={18} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function OrderDetail({ order, justPlaced }: { order: Order; justPlaced: boolean }) {
  return (
    <div className="inner-page">
      <a className="text-link back-link" href={paths.orders}><ArrowLeft size={16} aria-hidden="true" /> Đơn hàng của bạn</a>
      <div className={`page-heading${justPlaced ? ' order-confirmation' : ''}`}>
        {justPlaced && <CircleCheck size={36} aria-hidden="true" />}
        <h1>{justPlaced ? 'Đặt hàng thành công' : `Đơn hàng ${order.id}`}</h1>
        <p>{justPlaced && `${order.id} · `}{orderDate.format(new Date(order.placedAt))}</p>
        <OrderStatusBadge status={order.status} />
      </div>
      <div className="purchase-grid">
        <section className="panel order-products">
          <h2>Sản phẩm đã đặt</h2>
          <ul className="summary-items">{order.items.map((item) => <li key={item.productId}><span><a className="text-link" href={productPath(item.productId)}>{item.name}</a> × {item.quantity}</span><strong>{formatAmount(item.unitPrice * item.quantity)}</strong></li>)}</ul>
          <PriceBreakdown {...order.totals} />
        </section>
        <section className="panel order-details">
          <h2>Thông tin nhận hàng</h2>
          <address><strong>{order.customer.name}</strong><span>{order.customer.phone}</span><span>{order.customer.address}, {order.customer.city}</span></address>
          <h2>Thanh toán</h2>
          <OrderPayment order={order} />
          <p className="order-updated"><ClipboardList size={17} aria-hidden="true" /> Cập nhật {orderDate.format(new Date(order.updatedAt))}</p>
          <a className="button button-primary wide-button" href={paths.catalog}>Tiếp tục mua sắm <ArrowRight size={17} aria-hidden="true" /></a>
        </section>
      </div>
    </div>
  );
}
