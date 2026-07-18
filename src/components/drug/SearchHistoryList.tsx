"use client";

import { useState } from "react";
import Link from "next/link";
import { History, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface HistoryItem {
  id: string;
  rxcui: string;
  name: string;
  viewedAt: string;
}

function groupByDay(items: HistoryItem[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const groups: { label: string; items: HistoryItem[] }[] = [
    { label: "Today", items: [] },
    { label: "Yesterday", items: [] },
    { label: "Earlier", items: [] },
  ];

  for (const item of items) {
    const d = new Date(item.viewedAt);
    const dayStart = new Date(d);
    dayStart.setHours(0, 0, 0, 0);

    if (dayStart.getTime() === today.getTime()) groups[0].items.push(item);
    else if (dayStart.getTime() === yesterday.getTime())
      groups[1].items.push(item);
    else groups[2].items.push(item);
  }

  return groups.filter((g) => g.items.length > 0);
}

export function SearchHistoryList({
  initialItems,
}: {
  initialItems: HistoryItem[];
}) {
  const supabase = createClient();
  const [items, setItems] = useState(initialItems);

  async function handleRemove(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id));
    const { error } = await supabase
      .from("search_history")
      .delete()
      .eq("id", id);
    if (error) console.error("Failed to remove history entry:", error.message);
  }

  async function handleClearAll() {
    const previous = items;
    setItems([]);
    const ids = previous.map((i) => i.id);
    const { error } = await supabase
      .from("search_history")
      .delete()
      .in("id", ids);
    if (error) {
      console.error("Failed to clear history:", error.message);
      setItems(previous);
    }
  }

  if (items.length === 0) {
    return (
      <div className="border-2 border-dashed border-ink/15 px-4 py-10 text-center">
        <History className="mx-auto h-6 w-6 text-ink/25" />
        <p className="mt-3 font-sans text-sm text-ink/40">
          No search history yet. Drugs you look up will appear here.
        </p>
      </div>
    );
  }

  const groups = groupByDay(items);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleClearAll}
          className="font-sans text-xs text-ink/40 hover:text-severity-major hover:underline"
        >
          Clear all history
        </button>
      </div>

      {groups.map((group) => (
        <div key={group.label}>
          <h2 className="mb-3 font-sans text-xs font-medium uppercase tracking-wide text-ink/40">
            {group.label}
          </h2>
          <ul className="flex flex-col gap-2">
            {group.items.map((item) => (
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
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-ink/35">
                    {new Date(item.viewedAt).toLocaleTimeString("en-US", {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemove(item.id)}
                    title="Remove from history"
                    className="text-ink/25 transition-colors hover:text-severity-major"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
