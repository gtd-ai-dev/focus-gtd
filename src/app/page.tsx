import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { GtdWorkspace } from "@/components/GtdWorkspace";
import type {
  GtdContext,
  GtdItem,
  GtdList,
  McpTokenInfo,
  UserGtdPreferences,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [listsRes, contextsRes, itemsRes, prefsRes, tokensRes, profileRes] =
    await Promise.all([
      supabase
        .from("gtd_lists")
        .select("*")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .order("position", { ascending: true }),
      supabase
        .from("gtd_contexts")
        .select("*")
        .eq("user_id", user.id)
        .order("name", { ascending: true }),
      supabase
        .from("gtd_items")
        .select("*")
        .eq("user_id", user.id)
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
      supabase
        .from("user_gtd_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("mcp_tokens")
        .select("id, name, token_prefix, last_used_at, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("full_name")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

  const initialPreferences: UserGtdPreferences = (prefsRes.data as UserGtdPreferences) ?? {
    user_id: user.id,
    workflow_style: "balanced",
    custom_ai_rules: "",
    updated_at: new Date().toISOString(),
  };

  return (
    <GtdWorkspace
      userEmail={user.email ?? ""}
      userName={profileRes.data?.full_name || undefined}
      userId={user.id}
      initialLists={(listsRes.data ?? []) as GtdList[]}
      initialContexts={(contextsRes.data ?? []) as GtdContext[]}
      initialItems={(itemsRes.data ?? []) as GtdItem[]}
      initialPreferences={initialPreferences}
      initialTokens={(tokensRes.data ?? []) as McpTokenInfo[]}
    />
  );
}
