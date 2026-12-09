import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import LoginPage from "../../apps/stock-sim/app/login/page";
import InvestPage from "../../apps/stock-sim/app/invest/page";
import { ToastProvider } from "../../apps/stock-sim/contexts/ToastContext";
import MarketEventPanel from "../../apps/stock-sim/components/MarketEventPanel";
import GameManagementPage from "../../apps/admin/app/protected/game-management/page";
import "../events/admin-preview.css";

const view = new URLSearchParams(location.search).get("view");
function Screen() {
  if (view === "teacher") return <GameManagementPage />;
  if (view === "invest")
    return (
      <>
        <a href="?view=home">홈</a>
        <InvestPage />
      </>
    );
  if (view === "home")
    return (
      <>
        <a href="?view=invest">투자</a>
        <MarketEventPanel />
      </>
    );
  return <LoginPage />;
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    <ToastProvider>
      <Screen />
    </ToastProvider>
  </QueryClientProvider>,
);
