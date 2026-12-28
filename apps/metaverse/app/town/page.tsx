import { getTownState } from "@/actions/game";
import { TownClient } from "@/components/TownClient";

export default async function TownPage() {
  // getTownState checks the active session and redirects unauthorised visitors.
  const initialState = await getTownState();
  return <TownClient initialState={initialState} />;
}
