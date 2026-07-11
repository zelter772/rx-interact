"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Bookmark, StickyNote as StickyNoteIcon, Search } from "lucide-react";
import { SaveButton } from "@/components/drug/SaveButton";
import { StickyNote } from "@/components/drug/StickyNote";

type NoteFont = "caveat" | "kalam" | "patrick";
type NoteStyle = "sticky" | "plain";

interface SavedDrug {
  id: string;
  drugId: string;
  rxcui: string;
  name: string;
  notes: string | null;
  noteFont: NoteFont;
  noteStyle: NoteStyle;
  updatedAt: string | null;
}

export function SavedDrugsList({
  initialItems,
  onCountChange,
}: {
  initialItems: SavedDrug[];
  onCountChange?: (count: number) => void;
}) {
  const [items, setItems] = useState(initialItems);
  const [openNoteId, setOpenNoteId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    onCountChange?.(items.length);
  }, [items.length, onCountChange]);

  function handleUnsave(itemId: string) {
    setItems((prev) => prev.filter((i) => i.id !== itemId));
  }

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(term) ||
        (item.notes ?? "").toLowerCase().includes(term)
    );
  }, [items, query]);

  if (items.length === 0) {
    return (
      <div className="border-2 border-dashed border-ink/15 px-4 py-10 text-center">
        <Bookmark className="mx-auto h-6 w-6 text-ink/25" />
        <p className="mt-3 font-sans text-sm text-ink/40">
          You haven&apos;t saved any drugs yet. Search for a drug and use the
          Save button to build your list.
        </p>
        <Link
          href="/"
          className="mt-4 inline-block font-sans text-sm text-brand hover:underline"
        >
          Start searching
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 border-2 border-ink/15 bg-surface px-4 py-2.5">
        <Search className="h-4 w-4 shrink-0 text-ink/40" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search saved drugs or notes..."
          className="w-full bg-transparent font-sans text-sm text-ink placeholder:text-ink/35 focus:outline-none"
        />
        {query && (
          <span className="shrink-0 font-mono text-xs text-ink/35">
            {filtered.length} of {items.length}
          </span>
        )}
      </div>

      <ul className="flex flex-col gap-2">
        {filtered.map((item, i) => {
          const isNoteOpen = openNoteId === item.id;
          const hasNote = Boolean(item.notes?.trim());

          return (
            <li key={item.id}>
              <div className="flex items-center justify-between gap-3 border-2 border-ink/10 px-4 py-3">
                <Link
                  href={`/drug/${item.rxcui}`}
                  className="font-sans text-sm text-ink/80 hover:text-brand"
                >
                  {item.name}
                </Link>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOpenNoteId(isNoteOpen ? null : item.id)}
                    title={hasNote ? "View note" : "Add a note"}
                    className={`flex h-9 w-9 items-center justify-center border-2 transition-all active:scale-90 ${
                      hasNote
                        ? "border-gold bg-gold-light text-gold-dark"
                        : "border-ink/15 text-ink/40 hover:border-brand hover:text-brand"
                    }`}
                  >
                    <StickyNoteIcon
                      className="h-4 w-4"
                      fill={hasNote ? "currentColor" : "none"}
                    />
                  </button>
                  <SaveButton
                    drugId={item.drugId}
                    onSavedChange={(saved) => {
                      if (!saved) handleUnsave(item.id);
                    }}
                  />
                </div>
              </div>

              {isNoteOpen && (
                <StickyNote
                  savedItemId={item.id}
                  initialNote={item.notes}
                  initialFont={item.noteFont}
                  initialStyle={item.noteStyle}
                  updatedAt={item.updatedAt}
                  rotate={i % 2 === 0 ? "left" : "right"}
                  onSave={(updates) => {
                    setItems((prev) =>
                      prev.map((it) =>
                        it.id === item.id
                          ? {
                              ...it,
                              notes: updates.notes,
                              noteFont: updates.note_font,
                              noteStyle: updates.note_style,
                              updatedAt: updates.updated_at,
                            }
                          : it
                      )
                    );
                  }}
                />
              )}
            </li>
          );
        })}
      </ul>

      {query && filtered.length === 0 && (
        <p className="text-center font-sans text-sm text-ink/40">
          No saved drugs or notes match &quot;{query}&quot;.
        </p>
      )}
    </div>
  );
}
