"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { DrugSearchInput, type DrugResult } from "@/components/DrugSearchInput";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AuthButton } from "../AuthButton";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";
import { Loader2 } from "lucide-react";

const POPULAR_SEARCHES = [
  "warfarin",
  "ibuprofen",
  "metformin",
  "lisinopril",
  "sertraline",
];

const CAPSULE_COLORS = [
  "bg-brand",
  "bg-severity-moderate",
  "bg-gold",
  "bg-severity-minor",
  "bg-severity-major",
];

interface HomeSearchProps {
  drugCount: number;
  interactionCount: number;
}

export function HomeSearch({ drugCount, interactionCount }: HomeSearchProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"lookup" | "interaction">("lookup");
  const [drugA, setDrugA] = useState<DrugResult | null>(null);
  const [drugB, setDrugB] = useState<DrugResult | null>(null);
  const [loadingTerm, setLoadingTerm] = useState<string | null>(null);

  function handleLookupSelect(drug: DrugResult) {
    router.push(`/drug/${drug.rxcui}`);
  }

  function handleCheckInteraction() {
    if (drugA && drugB) {
      router.push(`/interaction?a=${drugA.rxcui}&b=${drugB.rxcui}`);
    }
  }

  async function handlePopularClick(term: string) {
    setLoadingTerm(term);
    try {
      const res = await fetch(
        `/api/rxnorm/search?q=${encodeURIComponent(term)}`
      );
      const data = await res.json();
      const match = data.results?.[0];
      if (match) {
        router.push(`/drug/${match.rxcui}`);
        return; // keep loadingTerm set through navigation, don't clear on success
      }
    } catch {
      // fall through to clear loading state below
    }
    setLoadingTerm(null);
  }

  // const HEADING_COPY = {
  //   lookup: {
  //     title: "Look up any drug, fast.",
  //     subtitle:
  //       "Search dosage, classification, warnings, and FDA-approved labeling — built for pharmacy students.",
  //   },
  //   interaction: {
  //     title: "Know before you combine.",
  //     subtitle:
  //       "Look up drugs, check interactions, and study with confidence — built for pharmacy students.",
  //   },
  // };

  return (
    <main className="relative mx-auto flex min-h-screen max-w-3xl flex-col items-center px-6 pt-20 sm:pt-28">
      <div className="absolute flex gap-2 right-6 top-6">
        <AuthButton />
        <ThemeToggle />
      </div>

      <h1 className="text-center font-display text-4xl font-semibold leading-tight text-ink sm:text-5xl">
        Know before you combine.
      </h1>
      <p className="mt-4 max-w-xl text-center font-sans text-base text-ink/60 sm:text-lg">
        Look up drugs, check interactions, and study with confidence — built for
        pharmacy students.
      </p>

      {/* <div key={tab} className="animate-fade-slide">
        <h1 className="text-center font-display text-4xl font-semibold leading-tight text-ink sm:text-5xl">
          {HEADING_COPY[tab].title}
        </h1>
        <p className="mt-4 max-w-xl text-center font-sans text-base text-ink/60 sm:text-lg">
          {HEADING_COPY[tab].subtitle}
        </p>
      </div> */}

      {/* <div className="mt-10 flex w-full max-w-xl border-b-2 border-ink/10">
        <button
          onClick={() => setTab("lookup")}
          className={`flex-1 border-b-2 pb-3 font-sans text-sm font-medium transition-colors ${
            tab === "lookup"
              ? "border-brand text-brand"
              : "-mb-0.5 border-transparent text-ink/40 hover:text-ink/60"
          }`}
        >
          Drug Lookup
        </button>
        <button
          onClick={() => setTab("interaction")}
          className={`flex-1 border-b-2 pb-3 font-sans text-sm font-medium transition-colors ${
            tab === "interaction"
              ? "border-brand text-brand"
              : "-mb-0.5 border-transparent text-ink/40 hover:text-ink/60"
          }`}
        >
          Check Interaction
        </button>
      </div> */}

      <div className="relative mt-10 flex w-full max-w-xl border-b-2 border-ink/10">
        <button
          onClick={() => setTab("lookup")}
          className={`flex-1 pb-3 font-sans text-sm font-medium transition-colors ${
            tab === "lookup" ? "text-brand" : "text-ink/40 hover:text-ink/60"
          }`}
        >
          Drug Lookup
        </button>
        <button
          onClick={() => setTab("interaction")}
          className={`flex-1 pb-3 font-sans text-sm font-medium transition-colors ${
            tab === "interaction"
              ? "text-brand"
              : "text-ink/40 hover:text-ink/60"
          }`}
        >
          Check Interaction
        </button>
        <div
          className="absolute bottom-0 h-0.5 w-1/2 bg-brand transition-transform duration-300 ease-out"
          style={{
            transform:
              tab === "interaction" ? "translateX(100%)" : "translateX(0%)",
          }}
        />
      </div>

      <div key={tab} className="mt-6 w-full max-w-xl animate-fade-slide">
        {tab === "lookup" ? (
          <DrugSearchInput
            placeholder="Search a drug, e.g. ibuprofen"
            onSelect={handleLookupSelect}
            autoFocus
          />
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <div className="flex-1">
              <DrugSearchInput placeholder="First drug" onSelect={setDrugA} />
            </div>
            <span className="hidden pt-3.5 font-mono text-xs text-ink/30 sm:block">
              vs
            </span>
            <div className="flex-1">
              <DrugSearchInput placeholder="Second drug" onSelect={setDrugB} />
            </div>
          </div>
        )}

        {tab === "interaction" && (
          <button
            onClick={handleCheckInteraction}
            disabled={!drugA || !drugB}
            className="mt-4 w-full bg-brand py-3 font-sans text-sm font-medium text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-ink/10 disabled:text-ink/30"
          >
            Check interaction
          </button>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
        <span className="font-sans text-xs text-ink/40">Popular:</span>
        {POPULAR_SEARCHES.map((term, i) => {
          const isLoading = loadingTerm === term;
          return (
            <button
              key={term}
              onClick={() => handlePopularClick(term)}
              disabled={loadingTerm !== null}
              className="group flex items-center overflow-hidden rounded-full border border-ink/10 text-xs font-medium transition-transform hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60"
            >
              <span
                className={`h-full px-2.5 py-1.5 text-white ${
                  CAPSULE_COLORS[i % CAPSULE_COLORS.length]
                }`}
              >
                {isLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : "●"}
              </span>
              <span className="bg-surface px-2.5 py-1.5 text-ink/70 group-hover:text-ink">
                {term}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-14 grid w-full max-w-xl grid-cols-3 divide-x-2 divide-ink/10 border-2 border-ink/10">
        <div className="flex flex-col items-center gap-1 px-4 py-5">
          <span className="font-mono text-2xl font-medium text-ink">
            {drugCount.toLocaleString()}
          </span>
          <span className="text-center font-sans text-xs text-ink/50">
            drugs indexed
          </span>
        </div>
        <div className="flex flex-col items-center gap-1 px-4 py-5">
          <span className="font-mono text-2xl font-medium text-ink">
            {interactionCount.toLocaleString()}
          </span>
          <span className="text-center font-sans text-xs text-ink/50">
            interactions tracked
          </span>
        </div>
        <div className="flex flex-col items-center gap-1 px-4 py-5">
          <span className="font-mono text-2xl font-medium text-ink/30">—</span>
          <span className="text-center font-sans text-xs text-ink/50">
            study mode (coming soon)
          </span>
        </div>
      </div>

      <p className="mb-16 mt-10 text-center font-sans text-xs text-ink/35">
        Interaction data provided by DDInter 2.0. Drug data normalized via
        RxNorm (NLM).
      </p>
      <div className="mb-16 max-w-lg text-center">
        <MedicalDisclaimer />
      </div>
    </main>
  );
}
