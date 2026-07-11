import Link from "next/link";
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Search,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  checkInteraction,
  isCheckError,
  type InteractionSeverity,
} from "@/lib/interactions";
import { AuthButton } from "@/components/AuthButton";
import { SEVERITY_STYLES } from "@/lib/severity-styles";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";

interface InteractionPageProps {
  searchParams: { a?: string; b?: string };
}

// const SEVERITY_STYLES: Record<
//   InteractionSeverity,
//   { label: string; bg: string; text: string; border: string }
// > = {
//   major: {
//     label: "Major",
//     bg: "bg-severity-major/10",
//     text: "text-severity-major",
//     border: "border-severity-major",
//   },
//   moderate: {
//     label: "Moderate",
//     bg: "bg-severity-moderate/10",
//     text: "text-severity-moderate",
//     border: "border-severity-moderate",
//   },
//   minor: {
//     label: "Minor",
//     bg: "bg-severity-minor/10",
//     text: "text-severity-minor",
//     border: "border-severity-minor",
//   },
//   unknown: {
//     label: "Unknown severity",
//     bg: "bg-ink/5",
//     text: "text-ink/60",
//     border: "border-ink/20",
//   },
// };

export default async function InteractionPage({
  searchParams,
}: InteractionPageProps) {
  const { a, b } = searchParams;

  if (!a || !b) {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 text-center">
        <p className="font-sans text-sm text-ink/50">
          Missing drugs to compare.
        </p>
        <Link
          href="/"
          className="mt-4 font-sans text-sm text-brand hover:underline"
        >
          Back to search
        </Link>
      </main>
    );
  }

  const result = await checkInteraction(a, b);

  if (isCheckError(result)) {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 text-center">
        <p className="font-sans text-sm text-ink/50">{result.message}</p>
        <Link
          href="/"
          className="mt-4 font-sans text-sm text-brand hover:underline"
        >
          Back to search
        </Link>
      </main>
    );
  }

  const severityStyle = SEVERITY_STYLES[result.severity ?? "unknown"];

  return (
    <main className="relative mx-auto min-h-screen max-w-2xl px-6 pb-20 pt-10">
      <div className="absolute flex gap-2 right-6 top-6">
        <AuthButton />
        <ThemeToggle />
      </div>

      <Link
        href="/"
        className="inline-flex items-center gap-1.5 font-sans text-sm text-ink/50 transition-colors hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to search
      </Link>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-center">
        <Link
          href={`/drug/${a}`}
          className="font-display text-xl font-semibold text-ink hover:text-brand sm:text-2xl"
        >
          {result.drugAName}
        </Link>
        <span className="font-mono text-sm text-ink/30">+</span>
        <Link
          href={`/drug/${b}`}
          className="font-display text-xl font-semibold text-ink hover:text-brand sm:text-2xl"
        >
          {result.drugBName}
        </Link>
      </div>

      <div className="mt-8">
        {result.status === "found" && (
          <div
            className={`border-2 px-5 py-5 ${severityStyle.border} ${severityStyle.bg}`}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className={`h-5 w-5 ${severityStyle.text}`} />
              <h1
                className={`font-sans text-sm font-semibold uppercase tracking-wide ${severityStyle.text}`}
              >
                {severityStyle.label} Interaction
              </h1>
            </div>
            <p className="mt-3 font-sans text-sm leading-relaxed text-ink/75">
              {result.severity === "unknown" ? (
                <>
                  {result.drugAName} and {result.drugBName} appear together in
                  our interaction dataset, but no clinical severity rating is
                  available for this pair — this typically means the interaction
                  is theoretical or doesn't exist at all, not well-established,
                  rather than a confirmed clinical concern. Still worth
                  confirming with a pharmacist if you're unsure.
                </>
              ) : (
                <>
                  {result.drugAName} and {result.drugBName} have a documented
                  interaction, rated {severityStyle.label.toLowerCase()} in
                  severity by DDInter. Discuss this combination with a
                  pharmacist or prescriber before use.
                </>
              )}
            </p>
            {result.description && (
              <p className="mt-3 font-sans text-sm leading-relaxed text-ink/70">
                {result.description}
              </p>
            )}
          </div>
        )}

        {result.status === "not_found" && (
          <div className="border-2 border-severity-minor bg-severity-minor/10 px-5 py-5">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-severity-minor" />
              <h1 className="font-sans text-sm font-semibold uppercase tracking-wide text-severity-minor">
                No Known Interaction
              </h1>
            </div>
            <p className="mt-3 font-sans text-sm leading-relaxed text-ink/75">
              We have no interaction on record between {result.drugAName} and{" "}
              {result.drugBName} in our dataset. This does not guarantee safety
              — always confirm with a pharmacist, especially for less common
              combinations.
            </p>
          </div>
        )}

        {result.status === "limited_coverage" && (
          <div className="border-2 border-dashed border-ink/20 bg-ink/5 px-5 py-5">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-ink/50" />
              <h1 className="font-sans text-sm font-semibold uppercase tracking-wide text-ink/60">
                Limited Data Available
              </h1>
            </div>
            <p className="mt-3 font-sans text-sm leading-relaxed text-ink/70">
              {!result.drugACovered && !result.drugBCovered
                ? `${result.drugAName} and ${result.drugBName} are`
                : !result.drugACovered
                ? `${result.drugAName} is`
                : `${result.drugBName} is`}{" "}
              not well represented in our current interaction dataset, so we
              can&apos;t confidently say whether an interaction exists. This is
              a gap in our data, not a confirmation of safety — check with a
              pharmacist for this combination.
            </p>
          </div>
        )}
      </div>

      <p className="mt-10 text-center font-sans text-xs text-ink/35">
        Interaction data sourced from DDInter 1.0, matched at the ingredient
        level. Route-specific formulations (e.g. topical vs. oral) are treated
        as the same drug for matching purposes. Coverage may be incomplete,
        especially for interactions between two drugs of the same therapeutic
        category.
      </p>
      <div className="mt-6 text-center">
        <a
          href={`https://www.google.com/search?q=${encodeURIComponent(
            `${result.drugAName} ${result.drugBName} interaction`
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 border-2 border-ink/15 px-4 py-2 font-sans text-sm text-ink/70 transition-colors hover:border-brand hover:text-brand"
        >
          <Search className="h-4 w-4" />
          Search the web for this interaction
        </a>
      </div>
      <div className="mt-3">
        <MedicalDisclaimer />
      </div>
    </main>
  );
}
