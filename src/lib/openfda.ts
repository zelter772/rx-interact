const OPENFDA_BASE = "https://api.fda.gov/drug/label.json";
import { withCache } from "@/lib/apiCache";

export interface DrugLabelInfo {
  indications: string[] | null;
  dosageAndAdministration: string[] | null;
  contraindications: string[] | null;
  warnings: string[] | null;
  adverseReactions: string[] | null;
  pregnancy: string[] | null;
  boxedWarning: string[] | null;
}

interface OpenFdaLabelResult {
  indications_and_usage?: string[];
  dosage_and_administration?: string[];
  contraindications?: string[];
  warnings?: string[];
  warnings_and_cautions?: string[];
  adverse_reactions?: string[];
  pregnancy?: string[];
  boxed_warning?: string[];
}

async function fetchLabelBySearch(
  query: string
): Promise<OpenFdaLabelResult | null> {
  const url = `${OPENFDA_BASE}?search=${encodeURIComponent(query)}&limit=1`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  return data?.results?.[0] ?? null;
}

/**
 * Strips FDA-internal cross-reference clutter — bracketed "[see Section X]"
 * pointers and bare "(5.1)" citation numbers — plus leading SPL section
 * headers like "1 INDICATIONS AND USAGE" that don't mean anything without
 * the full label document.
 */
function cleanClinicalParagraph(text: string): string {
  return text
    .replace(/^\d+(\.\d+)*\s+[A-Z][A-Z\s]+(?=[A-Z][a-z])/, "")
    .replace(/\[see [^\]]+\]/gi, "")
    .replace(/\(\s*\d+(\.\d+)?(\s*,\s*\d+(\.\d+)?)*\s*\)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function normalizeForDedup(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/**
 * openFDA often returns the same clinical content twice — once from a
 * "Highlights" summary section, once from the full label body — just
 * reworded slightly. This cleans each paragraph and drops near-duplicates,
 * keeping only genuinely distinct content.
 */
function cleanAndDedupe(
  paragraphs: string[] | undefined | null
): string[] | null {
  if (!paragraphs || paragraphs.length === 0) return null;

  const cleaned = paragraphs.map(cleanClinicalParagraph).filter(Boolean);
  const unique: string[] = [];

  for (const p of cleaned) {
    const key = normalizeForDedup(p);
    const isDuplicate = unique.some((existing) => {
      const existingKey = normalizeForDedup(existing);
      return (
        key.includes(existingKey.slice(0, 40)) ||
        existingKey.includes(key.slice(0, 40))
      );
    });
    if (!isDuplicate) unique.push(p);
  }

  return unique.length > 0 ? unique : null;
}

/**
 * Looks up FDA label content for a drug. Tries an exact rxcui match first
 * (most precise), then falls back to a text match on the generic/active
 * ingredient name, since not every ingredient-level rxcui has a directly
 * indexed label.
 */

export async function getDrugLabel(
  rxcui: string,
  name: string
): Promise<DrugLabelInfo | null> {
  return withCache(`openfda:label:${rxcui}`, async () => {
    let result = await fetchLabelBySearch(`openfda.rxcui:"${rxcui}"`);

    if (!result) {
      result = await fetchLabelBySearch(
        `openfda.generic_name:"${name.toLowerCase()}"`
      );
    }

    if (!result) return null;

    return {
      indications: cleanAndDedupe(result.indications_and_usage),
      dosageAndAdministration: cleanAndDedupe(result.dosage_and_administration),
      contraindications: cleanAndDedupe(result.contraindications),
      warnings: cleanAndDedupe(result.warnings ?? result.warnings_and_cautions),
      adverseReactions: cleanAndDedupe(result.adverse_reactions),
      pregnancy: cleanAndDedupe(result.pregnancy),
      boxedWarning: cleanAndDedupe(result.boxed_warning),
    };
  });
}
