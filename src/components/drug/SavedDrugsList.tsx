"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import { SaveButton } from "@/components/drug/SaveButton";

interface SavedDrug {
  id: string;
  drugId: string;
  rxcui: string;
  name: string;
}

export function SavedDrugsList({
  initialItems,
  onCountChange,
}: {
  initialItems: SavedDrug[];
  onCountChange?: (count: number) => void;
}) {
  const [items, setItems] = useState(initialItems);

  useEffect(() => {
    onCountChange?.(items.length);
  }, [items.length, onCountChange]);

  function handleUnsave(itemId: string) {
    setItems((prev) => prev.filter((i) => i.id !== itemId));
  }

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
    <ul className="flex flex-col gap-2">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex items-center justify-between gap-3 border-2 border-ink/10 px-4 py-3"
        >
          <Link
            href={`/drug/${item.rxcui}`}
            className="font-sans text-sm text-ink/80 hover:text-brand"
          >
            {item.name}
          </Link>
          <SaveButton
            drugId={item.drugId}
            onSavedChange={(saved) => {
              if (!saved) handleUnsave(item.id);
            }}
          />
        </li>
      ))}
    </ul>
  );
}
