"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { SEVERITY_STYLES } from "@/lib/severity-styles";
import type { DrugInteractionsList } from "@/lib/interactions";
import { ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";

const INITIAL_SHOW_COUNT = 8;

export function InteractionsSection({
  rxcui,
  drugName,
  interactions,
}: {
  rxcui: string;
  drugName: string;
  interactions: DrugInteractionsList | null;
}) {
  const [showAll, setShowAll] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);

  const handleShowAll = () => {
    setShowAll(true);
    // wait for the DOM to update with the expanded list before scrolling
    requestAnimationFrame(() => {
      listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  if (!interactions || !interactions.covered) {
    return (
      <div className="border-2 border-dashed border-ink/15 px-4 py-6 text-center">
        <p className="font-sans text-sm text-ink/40">
          This drug isn&apos;t well represented in our interaction dataset yet.
          Use Check Interaction from the homepage to check specific pairs.
        </p>
      </div>
    );
  }

  const { interactions: list } = interactions;

  if (list.length === 0) {
    return (
      <div className="border-2 border-dashed border-ink/15 px-4 py-6 text-center">
        <p className="font-sans text-sm text-ink/40">
          No known interactions on record for {drugName}.
        </p>
      </div>
    );
  }

  const counts = list.reduce((acc, i) => {
    acc[i.severity] = (acc[i.severity] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const summaryParts = (["major", "moderate", "minor", "unknown"] as const)
    .filter((s) => counts[s] > 0)
    .map((s) => `${counts[s]} ${SEVERITY_STYLES[s].label.toLowerCase()}`);

  const visible = showAll ? list : list.slice(0, INITIAL_SHOW_COUNT);
  const remaining = list.length - visible.length;
  const router = useRouter();

  return (
    <div className="flex flex-col gap-3">
      <p className="font-sans text-sm text-ink/60">
        {list.length} known interaction{list.length === 1 ? "" : "s"} on record:{" "}
        {summaryParts.join(", ")}.
      </p>

      <ul
        ref={listRef}
        className={`flex flex-col gap-2 ${
          showAll ? "max-h-[480px] overflow-y-auto pr-1" : ""
        }`}
      >
        {visible.map((i) => {
          const style = SEVERITY_STYLES[i.severity];
          return (
            <li key={i.rxcui}>
              <div
                role="button"
                tabIndex={0}
                onClick={() =>
                  router.push(`/interaction?a=${rxcui}&b=${i.rxcui}`)
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(`/interaction?a=${rxcui}&b=${i.rxcui}`);
                  }
                }}
                className={`flex cursor-pointer flex-col gap-1 border-2 px-4 py-3 transition-colors ${style.border} ${style.bg} hover:opacity-80`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-sans text-sm text-ink/80">
                      {i.name}
                    </span>

                    <a
                      href={`https://www.google.com/search?q=${encodeURIComponent(
                        i.name
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      title={`Search the web for ${i.name}`}
                      className="text-ink/30 transition-colors hover:text-brand"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                  <span
                    className={`font-sans text-xs font-medium uppercase tracking-wide ${style.text}`}
                  >
                    {style.label}
                  </span>
                </div>
                {i.description && (
                  <p className="font-sans text-xs leading-relaxed text-ink/60">
                    {i.description}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {remaining > 0 && (
        <button
          type="button"
          onClick={handleShowAll}
          className="self-start font-sans text-sm text-brand hover:underline"
        >
          Show all {list.length} interactions
        </button>
      )}

      {showAll && (
        <button
          type="button"
          onClick={() => {
            setShowAll(false);
            requestAnimationFrame(() => {
              listRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
            });
          }}
          className="self-start font-sans text-sm text-ink/50 hover:underline"
        >
          Show fewer
        </button>
      )}

      <p className="font-sans text-xs text-ink/40">
        Looking for a specific combination? Use{" "}
        <Link href="/" className="text-brand hover:underline">
          Check Interaction
        </Link>{" "}
        from the homepage to search directly.
      </p>
    </div>
  );
}
