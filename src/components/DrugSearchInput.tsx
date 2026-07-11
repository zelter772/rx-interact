"use client";

import { useEffect, useRef, useState } from "react";
import { Search, Loader2 } from "lucide-react";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";

export interface DrugResult {
  rxcui: string;
  name: string;
}

interface DrugSearchInputProps {
  placeholder?: string;
  onSelect: (drug: DrugResult) => void;
  autoFocus?: boolean;
}

export function DrugSearchInput({
  placeholder = "Search a drug…",
  onSelect,
  autoFocus = false,
}: DrugSearchInputProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<DrugResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const debouncedQuery = useDebouncedValue(query, 250);

  useEffect(() => {
    const term = debouncedQuery.trim();

    if (term.length < 2) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    fetch(`/api/rxnorm/search?q=${encodeURIComponent(term)}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setResults(data.results ?? []);
        setIsOpen(true);
        setActiveIndex(-1);
      })
      .catch(() => {
        if (!cancelled) setResults([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleSelect(drug: DrugResult) {
    setQuery(drug.name);
    setIsOpen(false);
    onSelect(drug);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!isOpen || results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      handleSelect(results[activeIndex >= 0 ? activeIndex : 0]);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="flex items-center gap-3 border-2 border-ink/15 bg-surface px-4 py-3.5 transition-colors focus-within:border-brand">
        <Search className="h-5 w-5 shrink-0 text-ink/40" strokeWidth={2} />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => results.length > 0 && setIsOpen(true)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className="w-full bg-transparent font-sans text-base text-ink placeholder:text-ink/35 focus:outline-none"
        />
        {isLoading && (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-ink/30" />
        )}
      </div>

      {isOpen && results.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full border-2 border-t-0 border-ink/15 bg-surface shadow-lg">
          {results.map((drug, i) => (
            <li key={drug.rxcui}>
              <button
                type="button"
                onClick={() => handleSelect(drug)}
                onMouseEnter={() => setActiveIndex(i)}
                className={`flex w-full items-baseline justify-between px-4 py-2.5 text-left font-sans text-sm transition-colors ${
                  i === activeIndex ? "bg-brand-light" : "hover:bg-paper"
                }`}
              >
                <span className="text-ink">{drug.name}</span>
                <span className="font-mono text-xs text-ink/35">
                  {drug.rxcui}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
