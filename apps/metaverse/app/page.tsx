import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { EntryClient } from "@/components/EntryClient";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ class?: string; code?: string; grade?: string }>;
}) {
  const session = await getSession();
  if (session) {
    redirect("/town");
  }

  const params = await searchParams;
  const initialClassCode = (params.class || params.code || "").toUpperCase();
  const initialGrade =
    params.grade === "middle" || params.grade === "high"
      ? params.grade
      : "elementary";

  return (
    <EntryClient
      initialClassCode={initialClassCode}
      initialGrade={initialGrade}
    />
  );
}
