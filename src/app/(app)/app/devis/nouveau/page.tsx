import { createClient } from "@/lib/supabase/server";
import { GenerateForm } from "./_components/generate-form";

export default async function NouveauDevisPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("metier")
    .eq("id", user!.id)
    .single();

  return <GenerateForm metier={profile?.metier} />;
}
