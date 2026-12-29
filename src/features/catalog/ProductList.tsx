import { SearchX } from 'lucide-react';
import { EmptyState } from '../../components/EmptyState';
import { paths } from '../../store/routes';
import type { Product } from './catalog';
import { ProductCard } from './ProductCard';

interface ProductListProps {
  products: Product[];
  onAdd: (product: Product) => void;
  heading?: 'h2' | 'h3';
}

export function ProductList({ products, onAdd, heading }: ProductListProps) {
  if (!products.length) return <EmptyState icon={SearchX} title="Không tìm thấy sản phẩm" description="Thử từ khóa khác hoặc xem toàn bộ danh mục." href={paths.catalog} action="Xem tất cả sản phẩm" />;

  return <div className="product-grid">{products.map((product) => <ProductCard key={product.id} product={product} onAdd={onAdd} heading={heading} />)}</div>;
}
