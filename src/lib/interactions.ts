import { createClient } from "@/lib/supabase/server";

export type InteractionSeverity = "major" | "moderate" | "minor" | "unknown";

export interface InteractionResult {
  status: "found" | "not_found" | "limited_coverage";
  severity?: InteractionSeverity;
  description?: string | null;
  drugAId: string;
  drugBId: string;
  drugAName: string;
  drugBName: string;
  drugACovered: boolean;
  drugBCovered: boolean;
}

export interface InteractionCheckError {
  status: "error" | "same_drug";
  message: string;
}

export interface DrugInteractionSummary {
  rxcui: string;
  name: string;
  severity: InteractionSeverity;
  description: string | null;
}

export interface DrugInteractionsList {
  covered: boolean;
  interactions: DrugInteractionSummary[];
}

function severityRank(s: InteractionSeverity): number {
  switch (s) {
    case "major":
      return 0;
    case "moderate":
      return 1;
    case "minor":
      return 2;
    default:
      return 3;
  }
}

/**
 * Lists all known interactions for a single drug (by internal drug id,
 * not rxcui). Mirrors checkInteraction's coverage semantics: zero
 * interaction rows referencing this drug means "not covered" -- it must
 * not be presented as "no known interactions", since that reads as a
 * false safety signal.
 */
export async function getInteractionsForDrug(
  drugId: string
): Promise<DrugInteractionsList> {
  const supabase = await createClient();

  const { data: rows, error } = await supabase
    .from("interactions")
    .select("drug_a_id, drug_b_id, severity, description")
    .or(`drug_a_id.eq.${drugId},drug_b_id.eq.${drugId}`);

  if (error) {
    console.error("Interaction list lookup failed:", error.message);
    return { covered: false, interactions: [] };
  }

  if (!rows || rows.length === 0) {
    return { covered: false, interactions: [] };
  }

  const otherIds = rows.map((r) =>
    r.drug_a_id === drugId ? r.drug_b_id : r.drug_a_id
  );

  // const { data: otherDrugs, error: drugsError } = await supabase
  //   .from("drugs")
  //   .select("id, name, rxcui")
  //   .in("id", otherIds);

  // if (drugsError || !otherDrugs) {
  //   console.error("Interacting drug lookup failed:", drugsError?.message);
  //   return { covered: true, interactions: [] };
  // }

  const CHUNK_SIZE = 100;
  const chunks: string[][] = [];
  for (let i = 0; i < otherIds.length; i += CHUNK_SIZE) {
    chunks.push(otherIds.slice(i, i + CHUNK_SIZE));
  }

  const chunkResults = await Promise.all(
    chunks.map((chunk) =>
      supabase.from("drugs").select("id, name, rxcui").in("id", chunk)
    )
  );

  const chunkError = chunkResults.find((r) => r.error);
  if (chunkError) {
    console.error("Interacting drug lookup failed:", chunkError.error?.message);
    return { covered: true, interactions: [] };
  }

  const otherDrugs = chunkResults.flatMap((r) => r.data ?? []);

  const drugMap = new Map(otherDrugs.map((d) => [d.id, d]));

  const interactions: DrugInteractionSummary[] = rows
    .map((r) => {
      const otherId = r.drug_a_id === drugId ? r.drug_b_id : r.drug_a_id;
      const other = drugMap.get(otherId);
      if (!other) return null;
      return {
        rxcui: other.rxcui,
        name: other.name,
        severity: r.severity as InteractionSeverity,
        description: r.description ?? null,
      };
    })
    .filter((x): x is DrugInteractionSummary => x !== null)
    .sort((a, b) => severityRank(a.severity) - severityRank(b.severity));

  console.log(
    `Interactions for drug ${drugId}: ${rows.length} rows, ${otherIds.length} other drugs`
  );

  return { covered: true, interactions };
}

export function isCheckError(
  result: InteractionResult | InteractionCheckError
): result is InteractionCheckError {
  return result.status === "error" || result.status === "same_drug";
}

/**
 * Checks for a known interaction between two drugs (identified by rxcui).
 * Distinguishes several outcomes rather than just "found/not found":
 * - "found": an interaction is on record, with severity
 * - "not_found": both drugs have interaction data in our set, but not
 *   with each other -- a genuine "nothing known" result
 * - "limited_coverage": one or both drugs have NO interaction records at
 *   all in our dataset, so absence of a match doesn't mean much -- this
 *   must never be presented the same way as "not_found", since that could
 *   read as a false safety signal.
 * - "error" / "same_drug": the check itself couldn't be completed, or
 *   doesn't make sense as asked. Callers must render these as "couldn't
 *   check" -- never fold them into "not_found".
 */
export async function checkInteraction(
  rxcuiA: string,
  rxcuiB: string
): Promise<InteractionResult | InteractionCheckError> {
  if (rxcuiA === rxcuiB) {
    return {
      status: "same_drug",
      message: "Can't check a drug against itself.",
    };
  }

  const supabase = await createClient();

  const { data: drugs, error: drugsError } = await supabase
    .from("drugs")
    .select("id, name, rxcui")
    .in("rxcui", [rxcuiA, rxcuiB]);

  if (drugsError) {
    console.error("Drug lookup failed:", drugsError.message);
    return { status: "error", message: "Could not look up one or both drugs." };
  }
  if (!drugs || drugs.length < 2) {
    return { status: "error", message: "Could not find one or both drugs." };
  }

  const drugA = drugs.find((d) => d.rxcui === rxcuiA);
  const drugB = drugs.find((d) => d.rxcui === rxcuiB);
  if (!drugA || !drugB) {
    return { status: "error", message: "Could not find one or both drugs." };
  }

  const [countAResult, countBResult] = await Promise.all([
    supabase
      .from("interactions")
      .select("*", { count: "exact", head: true })
      .or(`drug_a_id.eq.${drugA.id},drug_b_id.eq.${drugA.id}`),
    supabase
      .from("interactions")
      .select("*", { count: "exact", head: true })
      .or(`drug_a_id.eq.${drugB.id},drug_b_id.eq.${drugB.id}`),
  ]);

  if (countAResult.error || countBResult.error) {
    console.error(
      "Interaction coverage check failed:",
      countAResult.error?.message,
      countBResult.error?.message
    );
    return {
      status: "error",
      message: "Could not check interaction coverage.",
    };
  }

  const drugACovered = (countAResult.count ?? 0) > 0;
  const drugBCovered = (countBResult.count ?? 0) > 0;

  // interactions are stored with ids in sorted order (see seed script)
  const [sortedA, sortedB] = [drugA.id, drugB.id].sort();

  const { data: interactionRow, error: interactionError } = await supabase
    .from("interactions")
    .select("severity, description")
    .eq("drug_a_id", sortedA)
    .eq("drug_b_id", sortedB)
    .maybeSingle();

  if (interactionError) {
    console.error("Interaction lookup failed:", interactionError.message);
    return {
      status: "error",
      message: "Could not complete the interaction check.",
    };
  }

  const base = {
    drugAId: drugA.id,
    drugBId: drugB.id,
    drugAName: drugA.name,
    drugBName: drugB.name,
    drugACovered,
    drugBCovered,
  };

  if (interactionRow) {
    return {
      status: "found",
      severity: interactionRow.severity as InteractionSeverity,
      description: interactionRow.description ?? null,
      ...base,
    };
  }

  if (!drugACovered || !drugBCovered) {
    return { status: "limited_coverage", ...base };
  }

  return { status: "not_found", ...base };
}
