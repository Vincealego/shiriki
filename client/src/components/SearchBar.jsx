import { useEffect, useState } from 'react';

/** Debounced search input: calls onSearch only after the user pauses typing for `delay` ms. */
export default function SearchBar({ value = '', onSearch, delay = 350, placeholder = 'Search tools, gear, brands or asset tags…' }) {
  const [text, setText] = useState(value);

  useEffect(() => setText(value), [value]);

  useEffect(() => {
    if (text === value) return undefined;
    const t = setTimeout(() => onSearch(text), delay);
    return () => clearTimeout(t);
  }, [text, value, delay, onSearch]);

  return (
    <div className="search">
      <span className="search-icon" aria-hidden>⌕</span>
      <input
        type="search"
        aria-label="Search items"
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </div>
  );
}
