import { redirect } from "next/navigation";
import { logoutMetaverse } from "@/actions/auth";
import { getTownPageState } from "@/actions/game";
import { FinalReport } from "@/components/FinalReport";
import { TownClient } from "@/components/TownClient";

async function leaveReport() {
  "use server";
  await logoutMetaverse();
  redirect("/");
}

export default async function TownPage() {
  const initialState = await getTownPageState();
  // An ended class has a signed, read-only report. Never mount the game or
  // reconnect its classroom socket from this page.
  if (initialState.classStatus === "ended") {
    return <FinalReport state={initialState} leaveReport={leaveReport} />;
  }
  return <TownClient initialState={initialState} leaveReport={leaveReport} />;
}
