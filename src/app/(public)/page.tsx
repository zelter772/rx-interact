import { createClient } from "@/lib/supabase/server";
import { HomeSearch } from "@/components/home/HomeSearch";

export default async function HomePage() {
  const supabase = await createClient();

  const [{ count: drugCount }, { count: interactionCount }] = await Promise.all(
    [
      supabase.from("drugs").select("*", { count: "exact", head: true }),
      supabase.from("interactions").select("*", { count: "exact", head: true }),
    ]
  );

  return (
    <HomeSearch
      drugCount={drugCount ?? 0}
      interactionCount={interactionCount ?? 0}
    />
  );
}
