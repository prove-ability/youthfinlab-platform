import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { EntryClient } from "@/components/EntryClient";
import { previewFinplayClass } from "@/actions/auth";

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
  const value = params.class || params.code;
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  const initialClassCode = code.length <= 20 && code !== "OPEN" ? code : "";
  const initialGrade =
    params.grade === "elementary" || params.grade === "middle" || params.grade === "high"
      ? params.grade
      : undefined;
  const initialClass = initialClassCode ? await previewFinplayClass(initialClassCode).catch(() => null) : null;

  return (
    <EntryClient
      initialClassCode={initialClassCode}
      initialGrade={initialGrade}
      initialClass={initialClass}
    />
  );
}
