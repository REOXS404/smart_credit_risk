import { redirect } from "next/navigation";
import { createServerSideClient } from "@/lib/supabase-server";

export default async function RootPage() {
  const supabase = await createServerSideClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (session) {
    redirect("/dashboard");
  } else {
    redirect("/login");
  }
}