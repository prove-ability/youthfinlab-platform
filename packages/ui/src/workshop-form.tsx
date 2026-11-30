"use client";
import { useActionState, type ReactNode } from "react";

export function WorkshopForm({
  action,
  children,
}: {
  action: (data: FormData) => Promise<string>;
  children: ReactNode;
}) {
  const [message, submit, pending] = useActionState(
    async (_: string, data: FormData) => action(data),
    "",
  );
  return (
    <form action={submit}>
      <fieldset disabled={pending} className="space-y-3">
        <legend className="sr-only">입력 및 제출</legend>
        {children}
      </fieldset>
      <p role="status">{pending ? "저장 중…" : message}</p>
    </form>
  );
}
