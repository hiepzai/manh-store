import policy from '../../../shared/store-policy.json';
import type { Product } from '../catalog/catalog';

export type CartContents = Record<string, number>;

export interface CartItem {
  product: Product;
  quantity: number;
}

export const freeShippingMinimum = policy.shipping.freeAt;

export function cartItems(contents: CartContents, products: Product[]): CartItem[] {
  return products.flatMap((product) => {
    const quantity = Math.min(product.stock, contents[product.id]);
    return Number.isInteger(quantity) && quantity > 0 ? [{ product, quantity }] : [];
  });
}

export function cartTotals(items: CartItem[]) {
  const subtotal = items.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0);
  const shipping = subtotal > 0 && subtotal < policy.shipping.freeAt ? policy.shipping.fee : 0;
  return { subtotal, shipping, total: subtotal + shipping };
}
