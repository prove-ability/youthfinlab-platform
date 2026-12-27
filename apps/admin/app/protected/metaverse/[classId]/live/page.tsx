import { getMetaverseClassSummary } from "@/actions/metaverseActions";
import { redirect } from "next/navigation";
import { MetaverseLiveBoard } from "./components/metaverse-live-board";

export default async function MetaverseClassLivePage({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  const { classId } = await params;
  const result = await getMetaverseClassSummary(classId);

  if ("success" in result) {
    redirect("/login");
  }

  return <MetaverseLiveBoard initialSummary={result} />;
}
