const action =
  (name: string) =>
  async (...args: unknown[]) => {
    const response = await fetch("/__class_flow/" + name, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(args),
    });
    if (!response.ok) throw new Error(await response.text());
    return response.json();
  };
export const login = (form: FormData) =>
  action("login")(Object.fromEntries(form));
export const buyStock = action("buyStock");
export const sellStock = action("sellStock");
export const getStocksForInvest = action("getStocksForInvest");
export const getStudentMarketScenario = action("getStudentMarketScenario");
export const saveMarketDecision = action("saveMarketDecision");
export const getMarketScenarioAdmin = action("getMarketScenarioAdmin");
export const getGameManagementData = action("getGameManagementData");
export const incrementDayAndPayAllowance = action(
  "incrementDayAndPayAllowance",
);
export const configureMarketScenario = action("configureMarketScenario");
export const updateClassCurrentDay = action("updateClassCurrentDay");
export const getTransactionHistory = action("getTransactionHistory");
export const getStockHistory = action("getStockHistory");
