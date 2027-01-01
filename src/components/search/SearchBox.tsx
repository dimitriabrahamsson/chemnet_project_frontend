'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { exploreApi, type ExploreKind, type SearchSuggestion } from '@/services/api';
import { getCategoryColor } from '@/constants/categories';
import { PRIMARY_BUTTON } from '@/constants/buttons';

interface SearchBoxProps {
  kind: ExploreKind;
  value: string;
  onValueChange: (value: string) => void;
  /** Search for what was typed (Enter or the button) or for a picked suggestion. */
  onSearch: (value: string, suggestion?: SearchSuggestion) => void;
  placeholder: string;
  label: string;
  isLoading?: boolean;
}

/**
 * The one search field of every search page. While typing it lists matches
 * with their type and number of studies, so people pick the right one
 * (a chemical or a whole class, which of several same-named researchers).
 */
export default function SearchBox({ kind, value, onValueChange, onSearch, placeholder, label, isLoading = false }: SearchBoxProps) {
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typedRef = useRef(false);
  const requestRef = useRef(0);
  const listId = useId();
  const inputId = useId();

  useEffect(() => {
    if (!typedRef.current) return;
    const q = value.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    const request = ++requestRef.current;
    const timer = window.setTimeout(async () => {
      const found = await exploreApi.suggest(kind, q);
      if (request !== requestRef.current) return;
      setSuggestions(found);
      setActive(-1);
      setOpen(found.length > 0);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [kind, value]);

  const pick = (suggestion: SearchSuggestion) => {
    typedRef.current = false;
    setOpen(false);
    onValueChange(suggestion.name);
    onSearch(suggestion.name, suggestion);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (open && active >= 0 && suggestions[active]) {
      pick(suggestions[active]);
      return;
    }
    const text = value.trim();
    if (!text) return;
    typedRef.current = false;
    setOpen(false);
    onSearch(text);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => (index + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <form onSubmit={submit} role="search" className="relative">
      <label htmlFor={inputId} className="sr-only">{label}</label>
      <div className="flex items-center gap-3 rounded-xl border-2 border-gray-300 bg-white pl-4 pr-2 h-16 focus-within:border-accent transition-colors">
        <Search size={22} className="shrink-0 text-gray-500" aria-hidden="true" />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          value={value}
          onChange={(event) => {
            typedRef.current = true;
            onValueChange(event.target.value);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => suggestions.length > 0 && typedRef.current && setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent text-lg text-ink placeholder:text-gray-500 outline-none"
        />
        {isLoading && (
          <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-accent border-t-transparent" aria-label="Searching" />
        )}
        <button
          type="submit"
          disabled={isLoading || !value.trim()}
          className={`${PRIMARY_BUTTON} h-12`}
        >
          <Search size={18} aria-hidden="true" />
          Search
        </button>
      </div>

      {open && suggestions.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-[4.5rem] z-30 rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl"
        >
          {suggestions.map((suggestion, index) => (
            <li
              key={`${suggestion.name}-${suggestion.person ?? index}`}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => {
                event.preventDefault();
                pick(suggestion);
              }}
              onMouseEnter={() => setActive(index)}
              className={`flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-3 py-2.5 ${index === active ? 'bg-accent/10' : ''}`}
            >
              <span className="min-w-0 flex-1 font-medium text-ink">{suggestion.name}</span>
              <TypeChip suggestion={suggestion} />
              {suggestion.studies !== undefined && (
                <span className="w-24 text-right font-mono text-xs text-gray-600">
                  {suggestion.studies.toLocaleString()} {suggestion.studies === 1 ? 'study' : 'studies'}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

function TypeChip({ suggestion }: { suggestion: SearchSuggestion }) {
  if (suggestion.category) {
    const color = getCategoryColor(suggestion.category);
    return (
      <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ color, background: `${color}1A` }}>
        {suggestion.type}
      </span>
    );
  }
  const tone = suggestion.is_class
    ? 'bg-accent/10 text-accent'
    : suggestion.person !== undefined
      ? 'bg-gray-100 text-gray-700 max-w-[18rem] truncate'
      : 'bg-gray-100 text-gray-700';
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`} title={suggestion.type}>
      {suggestion.type}
    </span>
  );
}
