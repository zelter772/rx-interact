import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getDrugProperties,
  getRelatedConcepts,
  getDrugClasses,
} from "@/lib/rxnorm";
import { getDrugLabel } from "@/lib/openfda";
import { DrugDetailView } from "@/components/drug/DrugDetailView";
import { getInteractionsForDrug } from "@/lib/interactions";
import type { Metadata } from "next";

interface DrugPageProps {
  params: { id: string };
}

const TTY_LABELS: Record<string, string> = {
  IN: "Active Ingredient",
  BN: "Brand Name",
  SCD: "Generic Product",
  SBD: "Brand Product",
  PIN: "Precise Ingredient",
};

export async function generateMetadata({
  params,
}: DrugPageProps): Promise<Metadata> {
  const rxcui = params.id;
  const supabase = await createClient();

  const { data: dbDrug } = await supabase
    .from("drugs")
    .select("name")
    .eq("rxcui", rxcui)
    .maybeSingle();

  const properties = dbDrug ? null : await getDrugProperties(rxcui);
  const name = dbDrug?.name ?? properties?.name;

  if (!name) {
    return { title: "Drug not found | Rx Interact" };
  }

  return {
    title: `${name} | Rx Interact`,
    description: `Interactions, dosage, and clinical information for ${name} on Rx Interact.`,
  };
}

export default async function DrugPage({ params }: DrugPageProps) {
  const rxcui = params.id;
  const supabase = await createClient();

  const [{ data: dbDrug }, properties] = await Promise.all([
    supabase.from("drugs").select("*").eq("rxcui", rxcui).maybeSingle(),
    getDrugProperties(rxcui),
  ]);

  if (!dbDrug && !properties) {
    notFound();
  }

  const name = dbDrug?.name ?? properties?.name ?? "Unknown drug";
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [related, drugClasses, label, interactions] = await Promise.all([
    getRelatedConcepts(rxcui),
    getDrugClasses(rxcui),
    getDrugLabel(rxcui, name),
    dbDrug ? getInteractionsForDrug(dbDrug.id) : Promise.resolve(null),
    user && dbDrug
      ? supabase.from("search_history").insert({
          user_id: user.id,
          drug_id: dbDrug.id,
        })
      : Promise.resolve(null),
  ]);

  const ttyLabel = properties?.tty
    ? TTY_LABELS[properties.tty] ?? properties.tty
    : null;

  return (
    <DrugDetailView
      rxcui={rxcui}
      drugDbId={dbDrug?.id ?? null}
      name={name}
      ttyLabel={ttyLabel}
      synonym={properties?.synonym ?? null}
      related={related}
      drugClasses={drugClasses}
      label={label}
      interactions={interactions}
    />
  );
}
