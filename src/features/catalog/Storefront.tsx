import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play, ShoppingBag, Truck } from 'lucide-react';
import { formatAmount } from '@cop-store/payment';
import heroImage from '../../assets/atelier-collection.jpg';
import studioImage from '../../assets/studio-collection.jpg';
import blueImage from '../../assets/store-hero-blue.jpg';
import { paths, productPath } from '../../store/routes';
import { categories, normalizeSearch, productImage, productImages, type CategoryId, type Product } from './catalog';
import { ProductCard, ProductImage } from './ProductCard';
import { ProductList } from './ProductList';

interface StorefrontProps {
  products: Product[];
  onAdd: (product: Product, quantity?: number) => void;
}

const banners = [
  { image: heroImage, alt: 'Laptop bạc, tai nghe và bàn phím trên nền cam', width: 1536, height: 1024, href: paths.catalog },
  { image: studioImage, alt: 'Thiết bị cho góc làm việc trên nền tím', width: 1511, height: 1041, href: `${paths.catalog}?loai=accessories` },
  { image: blueImage, alt: 'Laptop và tai nghe trong studio ánh sáng xanh', width: 1536, height: 1024, href: `${paths.catalog}?loai=audio` },
];

const categoryImages = {
  laptop: productImages.laptop.src,
  mobile: productImages.phone.src,
  audio: productImages.headphones.src,
  accessories: productImages.keyboard.src,
};

function BannerSlider() {
  const [slide, setSlide] = useState(0);
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const current = banners[slide];

  useEffect(() => {
    if (!playing || hovered || focused) return;
    const timer = window.setInterval(() => setSlide((index) => (index + 1) % banners.length), 5200);
    return () => window.clearInterval(timer);
  }, [playing, hovered, focused]);

  function step(direction: number) {
    setSlide((index) => (index + direction + banners.length) % banners.length);
  }

  return (
    <section className="reference-hero collection-hero" aria-label="Bộ sưu tập công nghệ" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      <a className="hero-slide-link" href={current.href}>
        <img src={current.image} alt={current.alt} width={current.width} height={current.height} fetchPriority={slide === 0 ? 'high' : undefined} />
        <span className="hero-slide-cta">Xem bộ sưu tập <ArrowUpRight size={17} aria-hidden="true" /></span>
      </a>
      <button className="hero-control hero-previous" type="button" onClick={() => step(-1)} aria-label="Ảnh trước"><ChevronLeft size={23} aria-hidden="true" /></button>
      <button className="hero-control hero-next" type="button" onClick={() => step(1)} aria-label="Ảnh tiếp theo"><ChevronRight size={23} aria-hidden="true" /></button>
      <div className="hero-pagination" aria-label="Chọn ảnh">
        {banners.map(({ alt }, index) => (
          <button key={alt} type="button" aria-label={`Ảnh ${index + 1}`} aria-current={index === slide ? 'true' : undefined} onClick={() => setSlide(index)}><span /></button>
        ))}
        <button type="button" onClick={() => setPlaying((value) => !value)} aria-label={playing ? 'Tạm dừng trình chiếu' : 'Phát trình chiếu'}>
          {playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
        </button>
      </div>
    </section>
  );
}

export function Home({ products, onAdd }: StorefrontProps) {
  const shelf = useRef<HTMLDivElement>(null);

  function scrollProducts(direction: number) {
    const container = shelf.current;
    if (!container) return;
    const width = container.firstElementChild?.getBoundingClientRect().width ?? 0;
    const gap = Number.parseFloat(getComputedStyle(container).columnGap) || 0;
    container.scrollBy({ left: direction * (width + gap), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  return (
    <div className="reference-home">
      <h1 className="sr-only">Mạnh store</h1>
      <BannerSlider />

      <section className="reference-section page-width" aria-labelledby="categories-title">
        <h2 id="categories-title">Mua theo danh mục</h2>
        <p className="reference-intro">Khám phá thiết bị cho công việc, học tập và giải trí.</p>
        <div className="reference-category-grid">
          {Object.entries(categories).map(([id, { name }]) => (
            <a key={id} href={`${paths.catalog}?loai=${id}`}>
              <div className={`reference-category-image reference-category-${id}`}>
                <img src={categoryImages[id as CategoryId]} alt="" loading="lazy" />
              </div>
              <strong>{name}</strong>
            </a>
          ))}
        </div>
      </section>

      <section className="reference-section page-width reference-products" aria-labelledby="featured-title">
        <h2 id="featured-title">Sản phẩm của chúng tôi</h2>
        {products.length > 0 ? (
          <>
            <div className="reference-product-shelf" ref={shelf} role="region" tabIndex={0} aria-label="Danh sách sản phẩm cuộn ngang">
              {products.map((product) => <ProductCard key={product.id} product={product} onAdd={onAdd} />)}
            </div>
            <div className="reference-shelf-controls">
              <button className="icon-button" onClick={() => scrollProducts(-1)} aria-label="Cuộn về sản phẩm trước"><ChevronLeft size={23} aria-hidden="true" /></button>
              <a className="text-link" href={paths.catalog}>Xem tất cả sản phẩm <ArrowRight size={16} aria-hidden="true" /></a>
              <button className="icon-button" onClick={() => scrollProducts(1)} aria-label="Cuộn tới sản phẩm tiếp theo"><ChevronRight size={23} aria-hidden="true" /></button>
            </div>
          </>
        ) : <ProductList products={products} onAdd={onAdd} />}
      </section>

      <section className="reference-inspiration" aria-labelledby="inspiration-title">
        <div className="page-width reference-inspiration-inner">
          <div>
            <h2 id="inspiration-title">Cảm hứng cho góc làm việc</h2>
            <p>Mẹo chọn thiết bị phù hợp với nhu cầu và cách bố trí góc làm việc gọn gàng.</p>
            <a className="button button-primary" href={paths.blog}>Đọc blog <ArrowRight size={17} aria-hidden="true" /></a>
          </div>
          <img src={studioImage} alt="Bộ thiết bị trên bục tím" width={1511} height={1041} loading="lazy" />
          <img src={blueImage} alt="Laptop và tai nghe trong studio" width={1536} height={1024} loading="lazy" />
        </div>
      </section>

      {products.length > 0 && (
        <section className="reference-section page-width" aria-labelledby="gallery-title">
          <h2 id="gallery-title">Góc công nghệ <span className="reference-highlight">#MạnhStore</span></h2>
          <div className="reference-gallery">
            {products.slice(0, 8).map((product) => (
              <a key={product.id} href={productPath(product.id)} aria-label={`Xem ${product.name}`}>
                <img src={productImage(product.image)} alt={product.name} loading="lazy" />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function Catalog({ products, category, query, onAdd }: StorefrontProps & { category: string; query: string }) {
  const [sort, setSort] = useState('featured');
  const title = query ? 'Kết quả tìm kiếm' : Object.hasOwn(categories, category) ? categories[category as CategoryId].name : 'Tất cả sản phẩm';
  const term = normalizeSearch(query);
  const filtered = products.filter((product) => (!category || product.category === category) && normalizeSearch(`${product.name} ${categories[product.category].name}`).includes(term));
  if (sort !== 'featured') filtered.sort((a, b) => sort === 'low' ? a.price - b.price : b.price - a.price);

  function categoryLink(id: string) {
    const params = new URLSearchParams();
    if (query) params.set('tim', query);
    if (id) params.set('loai', id);
    return params.size ? `${paths.catalog}?${params}` : paths.catalog;
  }

  return (
    <div className="inner-page">
      <div className="page-heading reference-page-title"><h1>{title}</h1>{query && <p>Từ khóa “{query}”</p>}</div>
      <div className="catalog-controls">
        <nav className="filter-links" aria-label="Lọc theo danh mục">
          <a href={categoryLink('')} aria-current={!category ? 'true' : undefined}>Tất cả</a>
          {Object.entries(categories).map(([id, { name }]) => <a key={id} href={categoryLink(id)} aria-current={id === category ? 'true' : undefined}>{name}</a>)}
        </nav>
        <div className="catalog-meta">
          <p className="result-count" role="status">{filtered.length} sản phẩm</p>
          <label className="sort-select">Sắp xếp <select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Nổi bật</option><option value="low">Giá thấp đến cao</option><option value="high">Giá cao đến thấp</option></select></label>
        </div>
      </div>
      <ProductList products={filtered} onAdd={onAdd} heading="h2" />
    </div>
  );
}

export function ProductDetail({ products, product, onAdd, inCart }: StorefrontProps & { product: Product; inCart: number }) {
  const [quantity, setQuantity] = useState(1);
  const images = [product.image, ...product.gallery];
  const [selectedImage, setSelectedImage] = useState(product.image);
  const image = images.includes(selectedImage) ? selectedImage : product.image;
  const available = Math.max(0, product.stock - inCart);
  const selected = Math.min(quantity, Math.max(1, available));
  const related = products.filter((other) => other.id !== product.id);
  related.sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category));

  return (
    <div className="inner-page">
      <a className="text-link back-link" href={`${paths.catalog}?loai=${product.category}`}><ArrowLeft size={16} aria-hidden="true" /> {categories[product.category].name}</a>
      <div className="detail-grid">
        <div className="reference-product-media">
          {images.length > 1 && <div className="reference-thumbnails" role="group" aria-label="Ảnh sản phẩm">
            {images.map((option, index) => (
              <button key={option + index} type="button" aria-label={`Xem ảnh ${index + 1}`} aria-pressed={image === option} onClick={() => setSelectedImage(option)}>
                <img src={productImage(option)} alt="" />
              </button>
            ))}
          </div>}
          <ProductImage product={{ ...product, image }} />
        </div>
        <section className="detail-info">
          <p className="product-category">{categories[product.category].name}</p>
          <h1>{product.name}</h1>
          <strong className="detail-price">{formatAmount(product.price)}</strong>
          <p>{product.description}</p>
          <div className="detail-actions">
            <label>Số lượng <input className="detail-quantity" type="number" value={selected} min={1} max={Math.max(1, available)} disabled={!available} onChange={(event) => setQuantity(Math.max(1, Math.trunc(Number(event.target.value))))} /></label>
            <button type="button" className="button button-primary" onClick={() => onAdd(product, selected)} disabled={!available}><ShoppingBag size={18} aria-hidden="true" /> Thêm vào giỏ</button>
          </div>
          <p className="detail-stock"><Truck size={17} aria-hidden="true" /> {available > 0 ? `Còn ${available} sản phẩm có thể thêm` : product.stock ? 'Bạn đã thêm toàn bộ số lượng còn hàng vào giỏ.' : 'Sản phẩm đã hết hàng.'}</p>
          {product.specs.length > 0 && <div className="specs"><h2>Thông số sản phẩm</h2><dl>{product.specs.map(([label, value], index) => <div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div>}
        </section>
      </div>
      {related.length > 0 && <section className="home-section"><div className="section-heading"><h2>Có thể bạn quan tâm</h2></div><ProductList products={related.slice(0, 4)} onAdd={onAdd} /></section>}
    </div>
  );
}
