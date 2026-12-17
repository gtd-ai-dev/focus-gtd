import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/ProfileForm";

export const dynamic = "force-dynamic";

export const metadata = { title: "Meu perfil — FocusGTD" };

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/perfil");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone")
    .eq("user_id", user.id)
    .maybeSingle();

  return (
    <ProfileForm
      email={user.email ?? ""}
      initialName={profile?.full_name ?? ""}
      initialPhone={profile?.phone ?? null}
      createdAt={user.created_at}
    />
  );
}
