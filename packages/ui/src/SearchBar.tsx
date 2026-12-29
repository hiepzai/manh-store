import { useState, type FormEvent } from 'react';
import { Search } from 'lucide-react';

interface Suggestion {
  id: string;
  title: string;
  href: string;
  keywords?: string;
  detail?: string;
  image?: string;
}

interface SearchBarProps {
  items: Suggestion[];
  label: string;
  suggestionsLabel: string;
  initialValue?: string;
  onSearch: (query: string) => void;
  onSelect?: (id: string) => void;
}

export function normalizeSearch(value: string) {
  return value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').trim();
}

export function SearchBar({ items, label, suggestionsLabel, initialValue = '', onSearch, onSelect }: SearchBarProps) {
  const [value, setValue] = useState(initialValue);
  const [opened, setOpened] = useState(false);
  const term = normalizeSearch(value);
  const suggestions = term.length >= 2
    ? items.filter(({ title, keywords = '' }) => normalizeSearch(`${title} ${keywords}`).includes(term)).slice(0, 5)
    : [];

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOpened(false);
    onSearch(value.trim());
  }

  return (
    <div className="header-search" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpened(false);
    }} onKeyDown={(event) => { if (event.key === 'Escape') setOpened(false); }}>
      <form className="search-bar" role="search" onSubmit={search}>
        <input type="search" name="tim" value={value} onChange={(event) => { setValue(event.target.value); setOpened(true); }} onFocus={() => setOpened(true)} placeholder={`${label}…`} aria-label={label} enterKeyHint="search" autoComplete="off" />
        <button className="icon-button" type="submit" aria-label="Tìm kiếm"><Search size={19} aria-hidden="true" /></button>
      </form>
      {opened && suggestions.length > 0 && (
        <ul className="search-suggestions" aria-label={suggestionsLabel}>
          {suggestions.map(({ id, title, href, detail, image }) => (
            <li key={id}><a href={href} onClick={() => { setOpened(false); onSelect?.(id); }}>
              {image && <img src={image} alt="" />}
              <span><strong>{title}</strong>{detail && <small>{detail}</small>}</span>
            </a></li>
          ))}
        </ul>
      )}
    </div>
  );
}
