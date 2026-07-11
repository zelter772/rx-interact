"use client";

import { useState } from "react";
import { SavedDrugsList } from "@/components/drug/SavedDrugsList";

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

export function SavedDrugsDashboard({
  initialItems,
  memberSince,
}: {
  initialItems: SavedDrug[];
  memberSince: string;
}) {
  const [count, setCount] = useState(initialItems.length);

  return (
    <>
      <div className="mt-4 flex gap-6">
        <div>
          <p className="font-display text-2xl font-semibold text-ink">
            {count}
          </p>
          <p className="font-sans text-xs text-ink/40">
            drug{count === 1 ? "" : "s"} saved
          </p>
        </div>
        <div>
          <p className="font-display text-2xl font-semibold text-ink">
            {memberSince}
          </p>
          <p className="font-sans text-xs text-ink/40">member since</p>
        </div>
      </div>

      <div className="mt-10">
        <SavedDrugsList initialItems={initialItems} onCountChange={setCount} />
      </div>
    </>
  );
}
