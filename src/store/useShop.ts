import { useCallback, useEffect, useState } from 'react';
import { cartItems, type CartContents } from '../features/cart/cartModel';
import type { Product } from '../features/catalog/catalog';
import { api, errorText } from './api';

const cartKey = 'manh-store.cart.v2';
const legacyKey = 'mach-store.shop.v1';
const importKey = 'manh-store.cart-import';

function readCart(): CartContents {
  try {
    const value = localStorage.getItem(cartKey);
    const cart = value ? JSON.parse(value) : JSON.parse(localStorage.getItem(legacyKey) ?? 'null')?.cart;
    if (!cart || typeof cart !== 'object' || Array.isArray(cart)) return {};
    const entries = Object.entries(cart).filter((entry): entry is [string, number] => {
      const [id, quantity] = entry;
      return /^[a-z0-9-]{1,64}$/i.test(id) && typeof quantity === 'number' && Number.isInteger(quantity) && quantity > 0 && quantity <= 100000;
    });
    return Object.fromEntries(entries);
  } catch {
    return {};
  }
}

async function runWithLock<T>(key: string, task: () => T | Promise<T>): Promise<T> {
  return navigator.locks ? await navigator.locks.request(key, task) : await task();
}

async function loadCustomerCart() {
  return runWithLock(cartKey, async () => {
    const items = Object.entries(readCart()).map(([id, quantity]) => ({ id, quantity }));
    if (!items.length) return (await api<{ cart: CartContents }>('/cart')).cart;

    const requestId = localStorage.getItem(importKey) ?? crypto.randomUUID();
    localStorage.setItem(importKey, requestId);
    const { cart } = await api<{ cart: CartContents }>('/cart/import', 'POST', { requestId, items });
    localStorage.setItem(cartKey, '{}');
    localStorage.removeItem(importKey);
    return cart;
  });
}

export function useShop(products: Product[], customerId: string) {
  const [guest, setGuest] = useState(readCart);
  const [account, setAccount] = useState<{ owner: string; cart: CartContents; error: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const current = account?.owner === customerId ? account : null;
  const items = cartItems(customerId ? current?.cart ?? {} : guest, products);

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === cartKey || event.key === null) setGuest(readCart());
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useEffect(() => {
    if (!customerId) {
      setGuest(readCart());
      setAccount(null);
      return;
    }
    let active = true;
    void loadCustomerCart()
      .then((cart) => { if (active) setAccount({ owner: customerId, cart, error: '' }); })
      .catch((error) => { if (active) setAccount({ owner: customerId, cart: {}, error: errorText(error) }); });
    return () => { active = false; };
  }, [customerId, attempt]);

  const retry = useCallback(() => {
    setAccount(null);
    setAttempt((value) => value + 1);
  }, []);

  function updateGuest(change: (contents: CartContents) => void) {
    return runWithLock(cartKey, () => {
      const contents = { ...readCart() };
      change(contents);
      localStorage.setItem(cartKey, JSON.stringify(contents));
      localStorage.removeItem(importKey);
      setGuest(contents);
    });
  }

  function updateAccount(product: Product, difference: number | null) {
    if (!current || current.error) return Promise.reject(new Error('Giỏ hàng đang được tải. Vui lòng thử lại.'));
    return runWithLock(`manh-store.account-cart.${customerId}`, async () => {
      const { cart } = await api<{ cart: CartContents }>('/cart', 'PATCH', { id: product.id, difference });
      setAccount((previous) => previous?.owner === customerId ? { owner: customerId, cart, error: '' } : previous);
    });
  }

  function changeQuantity(product: Product, difference: number) {
    if (customerId) return updateAccount(product, difference);
    return updateGuest((contents) => {
      const requested = (cartItems(contents, [product])[0]?.quantity ?? 0) + difference;
      if (requested > product.stock) throw new Error('Số lượng trong giỏ đã đạt giới hạn tồn kho.');
      if (requested > 0) contents[product.id] = requested;
      else delete contents[product.id];
    });
  }

  function remove(product: Product) {
    return customerId ? updateAccount(product, null) : updateGuest((contents) => { delete contents[product.id]; });
  }

  async function refresh() {
    if (!customerId) return;
    await runWithLock(`manh-store.account-cart.${customerId}`, async () => {
      const { cart } = await api<{ cart: CartContents }>('/cart');
      setAccount((previous) => previous?.owner === customerId ? { owner: customerId, cart, error: '' } : previous);
    });
  }

  return { items, changeQuantity, remove, refresh, retry, waiting: Boolean(customerId && !current), error: current?.error ?? '' };
}
