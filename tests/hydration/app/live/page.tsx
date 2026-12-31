import { MetaverseLiveBoard } from "../../../../apps/admin/app/protected/metaverse/[classId]/live/components/metaverse-live-board";
import { getMetaverseLiveSummary } from "../../live-fixture";

export default async function Page() {
  return <MetaverseLiveBoard initialSummary={await getMetaverseLiveSummary("fixture")} />;
}
