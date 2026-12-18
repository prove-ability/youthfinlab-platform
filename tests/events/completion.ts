export const useRouter = () => ({
  push: (path: string) => history.pushState({}, "", path),
});
export const submitSurvey = async ({ rating }: { rating: number }) => ({
  success: rating === 8,
});
