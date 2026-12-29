import { useState, type FormEvent } from 'react';
import { formatAmount } from '@cop-store/payment';
import { Search } from 'lucide-react';
import { categories, normalizeSearch, productImage, type Product } from '../features/catalog/catalog';
import { paths, productPath } from '../store/routes';

export function SearchBar({ initialValue, products }: { initialValue: string; products: Product[] }) {
  const [value, setValue] = useState(initialValue);
  const [opened, setOpened] = useState(false);
  const term = normalizeSearch(value);
  const suggestions = term.length >= 2
    ? products.filter((product) => normalizeSearch(`${product.name} ${categories[product.category].name}`).includes(term)).slice(0, 5)
    : [];
  const showResults = opened && suggestions.length > 0;

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOpened(false);
    const query = value.trim();
    window.location.hash = query ? `${paths.catalog}?${new URLSearchParams({ tim: query })}` : paths.catalog;
  }

  return (
    <div className="header-search" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpened(false);
    }} onKeyDown={(event) => { if (event.key === 'Escape') setOpened(false); }}>
      <form className="search-bar" role="search" onSubmit={search}>
        <input type="search" name="tim" value={value} onChange={(event) => { setValue(event.target.value); setOpened(true); }} onFocus={() => setOpened(true)} placeholder="Tìm sản phẩm…" aria-label="Tìm sản phẩm" enterKeyHint="search" autoComplete="off" />
        <button className="icon-button" type="submit" aria-label="Tìm kiếm"><Search size={19} aria-hidden="true" /></button>
      </form>
      {showResults && (
        <ul className="search-suggestions" aria-label="Sản phẩm gợi ý">
          {suggestions.map((product) => (
            <li key={product.id}><a href={productPath(product.id)} onClick={() => setOpened(false)}>
              <img src={productImage(product.image)} alt="" />
              <span><strong>{product.name}</strong><small>{formatAmount(product.price)}</small></span>
            </a></li>
          ))}
        </ul>
      )}
    </div>
  );
}
