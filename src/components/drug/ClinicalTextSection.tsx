"use client";

import { useState, useRef } from "react";
import { splitIntoSentences } from "@/lib/text";

interface ClinicalTextSectionProps {
  title: string;
  paragraphs: string[];
  tone?: "default" | "warning";
}

const PREVIEW_COUNT = 3;

export function ClinicalTextSection({
  title,
  paragraphs,
  tone = "default",
}: ClinicalTextSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const sentences = paragraphs.flatMap(splitIntoSentences);
  const isLong = sentences.length > PREVIEW_COUNT;
  const visibleSentences =
    expanded || !isLong ? sentences : sentences.slice(0, PREVIEW_COUNT);
  const isWarning = tone === "warning";

  return (
    <section
      ref={sectionRef}
      className={`border-t-2 py-6 ${
        isWarning ? "border-severity-major/20" : "border-ink/10"
      }`}
    >
      <h2
        className={`mb-3 font-sans text-xs font-medium uppercase tracking-wide ${
          isWarning ? "text-severity-major" : "text-ink/40"
        }`}
      >
        {title}
      </h2>
      <ul className="flex flex-col gap-2">
        {visibleSentences.map((sentence, i) => (
          <li
            key={i}
            className="flex gap-2 font-sans text-sm leading-relaxed text-ink/75"
          >
            <span
              className={`mt-1.5 h-1 w-1 shrink-0 rounded-full ${
                isWarning ? "bg-severity-major" : "bg-ink/30"
              }`}
            />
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
          className="mt-2 font-sans text-xs font-medium text-brand hover:underline"
        >
          {expanded
            ? "Show less"
            : `Show ${sentences.length - PREVIEW_COUNT} more`}
        </button>
      )}
    </section>
  );
}
