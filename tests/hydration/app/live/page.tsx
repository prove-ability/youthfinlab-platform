import { MetaverseLiveBoard } from "../../../../apps/admin/app/protected/metaverse/[classId]/live/components/metaverse-live-board";
import { getMetaverseLiveSummary } from "../../live-fixture";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ size?: string }>;
}) {
  const id = (await searchParams).size === "100" ? "hundred" : "fixture";
  return <MetaverseLiveBoard initialSummary={await getMetaverseLiveSummary(id)} />;
}
