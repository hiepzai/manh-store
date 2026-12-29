import { formatAmount } from '@cop-store/payment';
import { ArrowLeft, ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { paths, productPath } from '../../store/routes';
import type { Product } from '../catalog/catalog';
import { ProductImage } from '../catalog/ProductCard';
import { cartTotals, type CartItem } from './cartModel';
import { OrderSummary } from './OrderSummary';

interface CartProps {
  items: CartItem[];
  onQuantityChange: (product: Product, difference: number) => void;
  onRemove: (product: Product) => void;
}

export function Cart({ items, onQuantityChange, onRemove }: CartProps) {
  const count = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="inner-page reference-cart">
      <div className="page-heading reference-page-title"><h1>Giỏ hàng của bạn</h1>{count > 0 && <p>{count} sản phẩm</p>}</div>
      {count === 0 ? (
        <EmptyState icon={ShoppingBag} title="Giỏ hàng đang trống" description="Chọn sản phẩm để bắt đầu mua sắm." href={paths.catalog} action="Xem sản phẩm" />
      ) : (
        <div className="reference-cart-body">
          <section className="panel cart-panel" aria-label="Sản phẩm trong giỏ">
            <div className="table-region" role="region" aria-label="Bảng giỏ hàng" tabIndex={0}>
              <table className="reference-cart-table">
                <thead><tr><th scope="col">Sản phẩm</th><th scope="col">Đơn giá</th><th scope="col">Số lượng</th><th scope="col">Thành tiền</th><th scope="col"><span className="sr-only">Xóa</span></th></tr></thead>
                <tbody>{items.map(({ product, quantity }) => (
                  <tr className="cart-item" key={product.id}>
                    <td><div className="reference-cart-product">
                      <a className="cart-thumb" href={productPath(product.id)} aria-label={`Xem ${product.name}`}><ProductImage product={product} /></a>
                      <div className="cart-product"><h2><a href={productPath(product.id)}>{product.name}</a></h2></div>
                    </div></td>
                    <td className="table-number">{formatAmount(product.price)}</td>
                    <td><div className="quantity-stepper" aria-label={`Số lượng ${product.name}`} role="group">
                      <button type="button" disabled={quantity === 1} onClick={() => onQuantityChange(product, -1)} aria-label={`Giảm số lượng ${product.name}`}><Minus size={15} aria-hidden="true" /></button>
                      <span>{quantity}</span>
                      <button type="button" disabled={quantity >= product.stock} onClick={() => onQuantityChange(product, 1)} aria-label={`Tăng số lượng ${product.name}`}><Plus size={15} aria-hidden="true" /></button>
                    </div></td>
                    <td className="table-number"><strong>{formatAmount(product.price * quantity)}</strong></td>
                    <td><button type="button" className="icon-button" onClick={() => onRemove(product)} aria-label={`Xóa ${product.name} khỏi giỏ`}><Trash2 size={19} aria-hidden="true" /></button></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <a className="text-link back-link" href={paths.catalog}><ArrowLeft size={16} aria-hidden="true" /> Tiếp tục mua sắm</a>
          </section>
          <OrderSummary totals={cartTotals(items)}>
            <a className="button button-primary wide-button" href={paths.checkout}>Tiến hành đặt hàng <ArrowRight size={18} aria-hidden="true" /></a>
          </OrderSummary>
        </div>
      )}
    </div>
  );
}
