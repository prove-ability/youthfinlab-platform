import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, teamWorkshops } from "@repo/db";
import { getSession } from "@/lib/session";
import IndividualDashboard from "@/components/IndividualDashboard";

export default async function Home() {
  const user = await getSession();
  if (!user) redirect("/login");
  const workshop = await db.query.teamWorkshops.findFirst({
    where: eq(teamWorkshops.classId, user.classId),
    columns: { classId: true },
  });
  if (workshop) redirect("/team");
  return <IndividualDashboard />;
}
