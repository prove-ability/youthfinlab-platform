import { AsyncLocalStorage } from "node:async_hooks";
type Jar = {
  get: (name: string) => { value: string } | undefined;
  set: (
    name: string,
    value: string,
    options: { httpOnly: boolean; path: string },
  ) => void;
};
export const requestCookies = new AsyncLocalStorage<Jar>();
export const cookies = async () => {
  const jar = requestCookies.getStore();
  if (!jar) throw new Error("Missing test request");
  return jar;
};
