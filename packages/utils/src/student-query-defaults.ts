/** stock-sim과 finance-sim의 조회 및 거래 재시도 정책. */
export const studentQueryDefaults = {
  queries: {
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: 1,
  },
  mutations: { retry: 0 },
} as const;
