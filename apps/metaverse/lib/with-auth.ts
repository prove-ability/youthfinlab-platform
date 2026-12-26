import { redirect } from "next/navigation";
import { getSession } from "./session";
import type { MetaverseSessionUser } from "./auth";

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
