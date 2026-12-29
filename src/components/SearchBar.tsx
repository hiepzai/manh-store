import { useMemo } from 'react';
import { formatAmount } from '@cop-store/payment';
import { SearchBar as SharedSearchBar } from '@cop-store/ui';
import { categories, productImage, type Product } from '../features/catalog/catalog';
import { paths, productPath } from '../store/routes';

export function SearchBar({ initialValue, products }: { initialValue: string; products: Product[] }) {
  const items = useMemo(() => products.map((product) => ({
    id: product.id,
    title: product.name,
    keywords: categories[product.category].name,
    href: productPath(product.id),
    image: productImage(product.image),
    detail: formatAmount(product.price),
  })), [products]);

  return (
    <SharedSearchBar items={items} label="Tìm sản phẩm" suggestionsLabel="Sản phẩm gợi ý" initialValue={initialValue} onSearch={(query) => {
      window.location.hash = query ? `${paths.catalog}?${new URLSearchParams({ tim: query })}` : paths.catalog;
    }} />
  );
}
