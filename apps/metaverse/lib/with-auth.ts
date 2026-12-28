import { redirect } from "next/navigation";
import { getSession, getSignedSession } from "./session";
import type { MetaverseSessionUser } from "./auth";

// Read the required fields and validate the current roster in one query.
export function withMemberRead<Member, T extends unknown[], R>(
  query: (user: MetaverseSessionUser) => Promise<Member[]>,
  handler: (member: Member, ...args: T) => Promise<R>,
) {
  return async (...args: T): Promise<R> => {
    const user = await getSignedSession();
    if (!user) redirect("/");
    const [member] = await query(user);
    if (!member) redirect("/");
    return handler(member, ...args);
  };
}

export function withAuth<T extends unknown[], R>(
  handler: (user: MetaverseSessionUser, ...args: T) => Promise<R>,
) {
  return async (...args: T): Promise<R> => {
    const user = await getSession();

    if (!user) {
      redirect("/");
    }

    return handler(user, ...args);
  };
}
