"use client";

import { useState, useRef } from "react";
import { AlertTriangle } from "lucide-react";
import { splitIntoSentences } from "@/lib/text";

const PREVIEW_COUNT = 5;

export function BoxedWarningSection({ paragraphs }: { paragraphs: string[] }) {
  const [expanded, setExpanded] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);
  const sentences = paragraphs.flatMap(splitIntoSentences);
  const isLong = sentences.length > PREVIEW_COUNT;
  const visibleSentences =
    expanded || !isLong ? sentences : sentences.slice(0, PREVIEW_COUNT);

  return (
    <div
      ref={sectionRef}
      className="mt-6 border-2 border-severity-major bg-severity-major/5 px-4 py-4"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-severity-major" />
        <h2 className="font-sans text-xs font-semibold uppercase tracking-wide text-severity-major">
          Boxed Warning
        </h2>
      </div>
      <ul className="mt-2 flex flex-col gap-1.5">
        {visibleSentences.map((sentence, i) => (
          <li
            key={i}
            className="flex gap-2 font-sans text-sm leading-relaxed text-ink/80"
          >
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-severity-major" />
            <span>{sentence}</span>
          </li>
        ))}
      </ul>
      {isLong && (
        <button
          type="button"
          onClick={() => {
            setExpanded((e) => {
              const next = !e;
              if (!next) {
                requestAnimationFrame(() => {
                  sectionRef.current?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  });
                });
              }
              return next;
            });
          }}
          className="mt-2 font-sans text-xs font-medium text-severity-major hover:underline"
        >
          {expanded
            ? "Show less"
            : `Show ${sentences.length - PREVIEW_COUNT} more`}
        </button>
      )}
    </div>
  );
}
