import Link from "next/link";
import { ArrowLeft, Bookmark, AlertTriangle } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ClinicalTextSection } from "@/components/drug/ClinicalTextSection";
import type { RelatedConcept, RelatedConcepts } from "@/lib/rxnorm";
import type { DrugLabelInfo } from "@/lib/openfda";
import { splitIntoSentences } from "@/lib/text";
import { SaveButton } from "@/components/drug/SaveButton";
import { AuthButton } from "@/components/AuthButton";
import type { DrugInteractionsList } from "@/lib/interactions";
// import { SEVERITY_STYLES } from "@/lib/severity-styles";
import { InteractionsSection } from "@/components/drug/InteractionsSection";
import { BoxedWarningSection } from "@/components/drug/BoxedWarningSection";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";
import { ExternalLink } from "lucide-react";

interface DrugDetailViewProps {
  rxcui: string;
  drugDbId: string | null;
  name: string;
  ttyLabel: string | null;
  synonym: string | null;
  related: RelatedConcepts;
  drugClasses: string[];
  label: DrugLabelInfo | null;
  interactions: DrugInteractionsList | null;
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t-2 border-ink/10 py-6">
      <h2 className="mb-3 font-sans text-xs font-medium uppercase tracking-wide text-ink/40">
        {title}
      </h2>
      {children}
    </section>
  );
}

function ConceptChip({ concept }: { concept: RelatedConcept }) {
  return (
    <Link
      href={`/drug/${concept.rxcui}`}
      className="border border-ink/15 bg-surface px-3 py-1.5 font-sans text-sm text-ink/70 transition-colors hover:border-brand hover:text-brand"
    >
      {concept.name}
    </Link>
  );
}

export function DrugDetailView({
  rxcui,
  drugDbId,
  name,
  ttyLabel,
  synonym,
  related,
  drugClasses,
  label,
  interactions,
}: DrugDetailViewProps) {
  const hasRelated =
    related.brandNames.length > 0 ||
    related.ingredients.length > 0 ||
    related.dosageForms.length > 0;

  return (
    <main className="relative mx-auto min-h-screen max-w-3xl px-6 pb-20 pt-10 animate-fade-slide">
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

      <div className="mt-8 flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-3xl font-semibold leading-tight text-ink sm:text-4xl">
              {name}
            </h1>

            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(
                name
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              title={`Search the web for ${name}`}
              className="text-ink/30 transition-colors hover:text-brand"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-ink/40">RXCUI {rxcui}</span>
            {ttyLabel && (
              <span className="border border-ink/15 px-2 py-0.5 font-sans text-xs text-ink/60">
                {ttyLabel}
              </span>
            )}
          </div>
          {synonym && synonym !== name && (
            <p className="mt-2 font-sans text-sm text-ink/50">
              Also known as {synonym}
            </p>
          )}
        </div>

        {/* <button
          type="button"
          disabled
          title="Sign in to save drugs to your list"
          className="flex shrink-0 items-center gap-1.5 border-2 border-ink/10 px-3 py-2 font-sans text-xs text-ink/30"
        >
          <Bookmark className="h-3.5 w-3.5" />
          Save
        </button> */}
        {drugDbId ? <SaveButton drugId={drugDbId} /> : null}
      </div>

      {/* {label?.boxedWarning && label.boxedWarning.length > 0 && (
        <div className="mt-6 border-2 border-severity-major bg-severity-major/5 px-4 py-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-severity-major" />
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wide text-severity-major">
              Boxed Warning
            </h2>
          </div>
          <p className="mt-2 font-sans text-sm leading-relaxed text-ink/80">
            {label.boxedWarning.join(" ")}
          </p>
        </div>
      )} */}

      {/* {label?.boxedWarning && label.boxedWarning.length > 0 && (
        <div className="mt-6 border-2 border-severity-major bg-severity-major/5 px-4 py-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-severity-major" />
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wide text-severity-major">
              Boxed Warning
            </h2>
          </div>
          <ul className="mt-2 flex flex-col gap-1.5">
            {label.boxedWarning
              .flatMap(splitIntoSentences)
              .map((sentence, i) => (
                <li
                  key={i}
                  className="flex gap-2 font-sans text-sm leading-relaxed text-ink/80"
                >
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-severity-major" />
                  <span>{sentence}</span>
                </li>
              ))}
          </ul>
        </div>
      )} */}

      {label?.boxedWarning && label.boxedWarning.length > 0 && (
        <BoxedWarningSection paragraphs={label.boxedWarning} />
      )}

      {drugClasses.length > 0 && (
        <Section title="Drug Class">
          <div className="flex flex-wrap gap-2">
            {drugClasses.map((cls) => (
              <span
                key={cls}
                className="bg-brand-light px-3 py-1.5 font-sans text-sm text-brand-dark"
              >
                {cls}
              </span>
            ))}
          </div>
        </Section>
      )}

      {label?.indications && (
        <ClinicalTextSection title="Used For" paragraphs={label.indications} />
      )}

      {label?.dosageAndAdministration && (
        <ClinicalTextSection
          title="Dosage & Administration"
          paragraphs={label.dosageAndAdministration}
        />
      )}

      {related.dosageForms.length > 0 && (
        <Section title="Available Forms">
          <div className="flex flex-wrap gap-2">
            {related.dosageForms.map((c) => (
              <span
                key={c.rxcui}
                className="border border-ink/15 px-3 py-1.5 font-sans text-sm text-ink/70"
              >
                {c.name}
              </span>
            ))}
          </div>
        </Section>
      )}

      {related.brandNames.length > 0 && (
        <Section title="Brand Names">
          <div className="flex flex-wrap gap-2">
            {related.brandNames.map((c) => (
              <ConceptChip key={c.rxcui} concept={c} />
            ))}
          </div>
        </Section>
      )}

      {related.ingredients.length > 0 && (
        <Section title="Active Ingredients">
          <div className="flex flex-wrap gap-2">
            {related.ingredients.map((c) => (
              <ConceptChip key={c.rxcui} concept={c} />
            ))}
          </div>
        </Section>
      )}

      {label?.contraindications && (
        <ClinicalTextSection
          title="Contraindications"
          paragraphs={label.contraindications}
          tone="warning"
        />
      )}

      {label?.warnings && (
        <ClinicalTextSection
          title="Warnings"
          paragraphs={label.warnings}
          tone="warning"
        />
      )}

      {label?.adverseReactions && (
        <ClinicalTextSection
          title="Common Side Effects"
          paragraphs={label.adverseReactions}
        />
      )}

      {label?.pregnancy && (
        <ClinicalTextSection
          title="Pregnancy Considerations"
          paragraphs={label.pregnancy}
        />
      )}

      {/* <Section title="Interactions">
        <div className="border-2 border-dashed border-ink/15 px-4 py-6 text-center">
          <p className="font-sans text-sm text-ink/40">
            Interaction data is coming soon. Use Check Interaction from the
            homepage once available.
          </p>
        </div>
      </Section> */}

      {/* <Section title="Interactions">
        {!interactions || !interactions.covered ? (
          <div className="border-2 border-dashed border-ink/15 px-4 py-6 text-center">
            <p className="font-sans text-sm text-ink/40">
              This drug isn&apos;t well represented in our interaction dataset
              yet. Use Check Interaction from the homepage to check specific
              pairs.
            </p>
          </div>
        ) : interactions.interactions.length === 0 ? (
          <div className="border-2 border-dashed border-ink/15 px-4 py-6 text-center">
            <p className="font-sans text-sm text-ink/40">
              No known interactions on record for {name}.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {interactions.interactions.map((i) => {
              const style = SEVERITY_STYLES[i.severity];
              return (
                <li key={i.rxcui}>
                  <Link
                    href={`/interaction?a=${rxcui}&b=${i.rxcui}`}
                    className={`flex items-center justify-between border-2 px-4 py-3 transition-colors ${style.border} ${style.bg} hover:opacity-80`}
                  >
                    <span className="font-sans text-sm text-ink/80">
                      {i.name}
                    </span>
                    <span
                      className={`font-sans text-xs font-medium uppercase tracking-wide ${style.text}`}
                    >
                      {style.label}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Section> */}

      <Section title="Interactions">
        <InteractionsSection
          rxcui={rxcui}
          drugName={name}
          interactions={interactions}
        />
      </Section>

      {!hasRelated && !label && (
        <p className="mt-6 font-sans text-sm text-ink/40">
          Limited reference data is available for this concept.
        </p>
      )}

      {label && (
        <p className="mt-8 font-sans text-xs text-ink/35">
          Clinical information sourced from FDA-approved drug labeling via
          openFDA.
        </p>
      )}
      <div className="mt-4">
        <MedicalDisclaimer />
      </div>
    </main>
  );
}
