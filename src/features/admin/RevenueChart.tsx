import { formatAmount } from '@cop-store/payment';
import type { AdminOrder } from '../../store/api';

const dateKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' });
const labelDate = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit' });

export function RevenueChart({ orders }: { orders: AdminOrder[] }) {
  const daily = new Map<string, { date: Date; amount: number }>();
  let total = 0;
  for (const order of orders) {
    if (order.status === 'cancelled') continue;
    const date = new Date(order.placedAt);
    const key = dateKey.format(date);
    const amount = order.totals.total;
    daily.set(key, { date, amount: (daily.get(key)?.amount ?? 0) + amount });
    total += amount;
  }
  const points = [...daily.values()].sort((a, b) => a.date.getTime() - b.date.getTime());
  const maximum = Math.max(1, ...points.map(({ amount }) => amount));
  const ticks = [1, 0.75, 0.5, 0.25, 0];

  return (
    <>
      <section className="panel admin-section revenue-total" aria-labelledby="revenue-total">
        <h2 id="revenue-total">Tổng giá trị đơn hàng</h2><strong>{formatAmount(total)}</strong>
      </section>
      <section className="panel admin-section reference-chart-panel" aria-labelledby="revenue-chart">
        <h2 id="revenue-chart">Giá trị đơn theo ngày</h2>
        {points.length ? (
          <div className="reference-chart">
            <div className="reference-chart-axis" aria-hidden="true">{ticks.map((tick) => <span key={tick}>{formatAmount(Math.round(tick * maximum))}</span>)}</div>
            <div className="reference-chart-scroll" tabIndex={0} role="region" aria-label="Biểu đồ cột giá trị đơn theo ngày">
              <ol className="reference-revenue-chart">
                {points.map(({ date, amount }) => (
                  <li key={dateKey.format(date)}>
                    <div className="revenue-chart-column">
                      <span className="revenue-chart-bar" style={{ height: `${(amount / maximum) * 100}%` }} aria-hidden="true" />
                    </div>
                    <time dateTime={dateKey.format(date)}>{labelDate.format(date)}</time>
                    <strong>{formatAmount(amount)}</strong>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        ) : <p className="admin-empty">Chưa có đơn hàng để hiển thị biểu đồ.</p>}
      </section>
    </>
  );
}
