export const useRouter = () => ({
  push(path: string) {
    if (path !== "/setup")
      throw new Error("Unexpected login destination: " + path);
    location.search = "?view=invest";
  },
  refresh() {},
});
export const useSearchParams = () => new URLSearchParams(location.search);
