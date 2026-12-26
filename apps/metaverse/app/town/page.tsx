import { getTownState } from "@/actions/game";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { TownClient } from "@/components/TownClient";

export default async function TownPage() {
  const session = await getSession();
  if (!session) {
    redirect("/");
  }

  const initialState = await getTownState();
  return <TownClient initialState={initialState} />;
}
