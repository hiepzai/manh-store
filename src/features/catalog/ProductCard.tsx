import { formatAmount } from '@cop-store/payment';
import { Package, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { productPath } from '../../store/routes';
import { categories, productImage, productImages, type Product } from './catalog';

export function ProductImage({ product, lazy = false }: { product: Product; lazy?: boolean }) {
  const [failedImage, setFailedImage] = useState('');
  return (
    <div className="product-image" data-image={Object.hasOwn(productImages, product.image) ? product.image : undefined}>
      {failedImage === product.image
        ? <Package size={32} aria-label="Ảnh sản phẩm chưa tải được" role="img" />
        : <img src={productImage(product.image)} alt={product.name} loading={lazy ? 'lazy' : undefined} referrerPolicy="no-referrer" onError={() => setFailedImage(product.image)} />}
    </div>
  );
}

interface ProductCardProps {
  product: Product;
  onAdd: (product: Product) => void;
  heading?: 'h2' | 'h3';
}

export function ProductCard({ product, onAdd, heading: Heading = 'h3' }: ProductCardProps) {
  return (
    <article className="product-card">
      <a className="product-image-link" href={productPath(product.id)} aria-label={`Xem ${product.name}`}><ProductImage product={product} lazy /></a>
      <div className="product-body">
        <p className="product-category">{categories[product.category].name}</p>
        <Heading><a href={productPath(product.id)}>{product.name}</a></Heading>
        <div className="product-price-row">
          <div><strong>{formatAmount(product.price)}</strong>{!product.stock && <p className="stock-sold-out">Hết hàng</p>}</div>
          <button type="button" className="add-button" onClick={() => onAdd(product)} disabled={!product.stock} aria-label={`Thêm vào giỏ sản phẩm ${product.name}`}>
            <ShoppingBag size={17} aria-hidden="true" /><span>Thêm vào giỏ</span>
          </button>
        </div>
      </div>
    </article>
  );
}
