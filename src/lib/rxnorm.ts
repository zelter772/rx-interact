import { createClient } from "@/lib/supabase/server";
import { withCache } from "@/lib/apiCache";

const RXNORM_BASE = "https://rxnav.nlm.nih.gov/REST";

export interface RxNormCandidate {
  rxcui: string;
  name: string;
  synonym?: string;
}

/**
 * Fast prefix search against our seeded `drugs` table via Postgres.
 */
async function dbPrefixSearch(
  term: string,
  limit: number
): Promise<RxNormCandidate[]> {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("search_drugs_prefix", {
    search_term: term,
    result_limit: limit,
  });

  if (error) {
    console.error("search_drugs_prefix error:", error.message);
    return [];
  }

  return (data ?? []).map((row: any) => ({ rxcui: row.rxcui, name: row.name }));
}

/**
 * Typo-tolerant fuzzy search using Postgres trigram similarity.
 */
async function dbFuzzySearch(
  term: string,
  limit: number
): Promise<RxNormCandidate[]> {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("search_drugs_fuzzy", {
    search_term: term,
    result_limit: limit,
  });

  if (error) {
    console.error("search_drugs_fuzzy error:", error.message);
    return [];
  }

  return (data ?? []).map((row: any) => ({ rxcui: row.rxcui, name: row.name }));
}

/**
 * Last-resort fallback — RxNorm's own live approximate matching, used only
 * when a term matches nothing in our seeded table (e.g. a very new drug).
 */
async function approximateSearch(
  term: string,
  limit: number
): Promise<RxNormCandidate[]> {
  const url = `${RXNORM_BASE}/approximateTerm.json?term=${encodeURIComponent(
    term
  )}&maxEntries=${limit}&option=1`;
  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(`RxNorm approximateTerm failed: ${res.status}`);
  }

  const data = await res.json();
  const rawCandidates = data?.approximateGroup?.candidate ?? [];

  const seenRxcuis = new Set<string>();
  const uniqueCandidates = rawCandidates.filter((c: any) => {
    if (!c.rxcui || seenRxcuis.has(c.rxcui)) return false;
    seenRxcuis.add(c.rxcui);
    return true;
  });

  const withNames = await Promise.all(
    uniqueCandidates.map(async (c: any) => {
      const name = c.name ?? (await getDrugNameByRxcui(c.rxcui));
      return name ? { rxcui: c.rxcui, name } : null;
    })
  );

  return withNames.filter((c): c is RxNormCandidate => c !== null);
}

/**
 * Main entry point: fast prefix search first, then trigram fuzzy search,
 * then RxNorm's live API as an absolute last resort.
 */
export async function searchDrugsByName(
  term: string,
  limit = 10
): Promise<RxNormCandidate[]> {
  const prefixResults = await dbPrefixSearch(term, limit);
  if (prefixResults.length > 0) return prefixResults;

  const fuzzyResults = await dbFuzzySearch(term, limit);
  if (fuzzyResults.length > 0) return fuzzyResults;

  return approximateSearch(term, limit);
}

/**
 * Fetch the canonical name for a given RxCUI (used for detail pages
 * and as a helper for the RxNorm fallback path).
 */
export async function getDrugNameByRxcui(
  rxcui: string
): Promise<string | null> {
  const url = `${RXNORM_BASE}/rxcui/${rxcui}/property.json?propName=RxNorm%20Name`;
  const res = await fetch(url);

  if (!res.ok) return null;

  const data = await res.json();
  return data?.propConceptGroup?.propConcept?.[0]?.propValue ?? null;
}

/**
 * Get related drug class info (used for detail pages).
 */
// export async function getDrugClasses(rxcui: string): Promise<string[]> {
//   const url = `${RXNORM_BASE}/rxclass/class/byRxcui.json?rxcui=${rxcui}`;
//   const res = await fetch(url);

//   if (!res.ok) return [];

//   const data = await res.json();
//   const groups = data?.rxclassDrugInfoList?.rxclassDrugInfo ?? [];

//   const classNames = groups
//     .map((g: any) => g?.rxclassMinConceptItem?.className)
//     .filter(Boolean);

//   return Array.from(new Set(classNames)) as string[];
// }

// export async function getDrugClasses(rxcui: string): Promise<string[]> {
//   try {
//     const url = `${RXNORM_BASE}/rxclass/class/byRxcui.json?rxcui=${rxcui}`;
//     const res = await fetch(url);
//     if (!res.ok) return [];

//     const data = await res.json();
//     const groups = data?.rxclassDrugInfoList?.rxclassDrugInfo ?? [];

//     // only keep genuine classification types — pharmacologic class,
//     // mechanism of action, and VA therapeutic class. Excludes DISEASE
//     // (indications/contraindications), CHEM, and PK, which aren't
//     // actually "what class this drug belongs to."
//     const relevantTypes = new Set(["EPC", "MOA", "VA"]);

//     const classNames = groups
//       .filter((g: any) =>
//         relevantTypes.has(g?.rxclassMinConceptItem?.classType)
//       )
//       .map((g: any) => g?.rxclassMinConceptItem?.className)
//       .filter(Boolean);

//     return Array.from(new Set(classNames)) as string[];
//   } catch (err) {
//     console.error(`getDrugClasses failed for rxcui ${rxcui}:`, err);
//     return [];
//   }
// }

export async function getDrugClasses(rxcui: string): Promise<string[]> {
  return withCache(`rxnorm:classes:${rxcui}`, async () => {
    try {
      const url = `${RXNORM_BASE}/rxclass/class/byRxcui.json?rxcui=${rxcui}`;
      const res = await fetch(url);
      if (!res.ok) return [];

      const data = await res.json();
      const groups = data?.rxclassDrugInfoList?.rxclassDrugInfo ?? [];

      const relevantTypes = new Set(["EPC", "MOA", "VA"]);

      const classNames = groups
        .filter((g: any) => !String(g?.minConcept?.name ?? "").includes("/"))
        .filter((g: any) =>
          relevantTypes.has(g?.rxclassMinConceptItem?.classType)
        )
        .map((g: any) => g?.rxclassMinConceptItem?.className)
        .filter(Boolean);

      return Array.from(new Set(classNames)) as string[];
    } catch (err) {
      console.error(`getDrugClasses failed for rxcui ${rxcui}:`, err);
      return [];
    }
  });
}

export interface RxNormProperties {
  rxcui: string;
  name: string;
  synonym: string | null;
  tty: string | null;
}

/**
 * Core properties for a concept — term type (ingredient, brand, etc.)
 * and any known synonym.
 */
export async function getDrugProperties(
  rxcui: string
): Promise<RxNormProperties | null> {
  const url = `${RXNORM_BASE}/rxcui/${rxcui}/properties.json`;

  let res: Response;
  try {
    res = await fetch(url);
  } catch (err) {
    console.error("RxNorm fetch failed:", err);
    return null;
  }

  if (!res.ok) return null;

  const data = await res.json();
  const props = data?.properties;
  if (!props) return null;

  return {
    rxcui: props.rxcui,
    name: props.name,
    synonym: props.synonym || null,
    tty: props.tty || null,
  };
}

export interface RelatedConcept {
  rxcui: string;
  name: string;
}

export interface RelatedConcepts {
  brandNames: RelatedConcept[];
  ingredients: RelatedConcept[];
  dosageForms: RelatedConcept[];
  clinicalDrugs: RelatedConcept[];
}

/**
 * Pulls related concepts across term types: brand names, active
 * ingredients, dosage forms, and specific clinical/branded formulations.
 */

export async function getRelatedConcepts(
  rxcui: string
): Promise<RelatedConcepts> {
  return withCache(`rxnorm:related:${rxcui}`, async () => {
    const empty: RelatedConcepts = {
      brandNames: [],
      ingredients: [],
      dosageForms: [],
      clinicalDrugs: [],
    };

    const url = `${RXNORM_BASE}/rxcui/${rxcui}/related.json?tty=BN+IN+DF+SCD+SBD`;
    const res = await fetch(url);
    if (!res.ok) return empty;

    const data = await res.json();
    const groups = data?.relatedGroup?.conceptGroup ?? [];

    function extract(tty: string): RelatedConcept[] {
      const group = groups.find((g: any) => g.tty === tty);
      const props = group?.conceptProperties ?? [];
      return props.map((p: any) => ({ rxcui: p.rxcui, name: p.name }));
    }

    return {
      brandNames: extract("BN"),
      ingredients: extract("IN"),
      dosageForms: extract("DF"),
      clinicalDrugs: [...extract("SCD"), ...extract("SBD")],
    };
  });
}
