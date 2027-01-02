import StockLogin from "../../apps/stock-sim/app/login/page";
import FinanceLogin from "../../apps/finance-sim/app/login/page";
import Onboarding from "../../apps/stock-sim/app/onboarding/page";
import SeedData from "../../apps/admin/app/protected/seed-data/page";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { QRDisplayModal } from "../../apps/admin/app/protected/classes/components/qr-display-modal";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ClassList } from "../../apps/admin/app/protected/classes/components/class-list";
import { ClassDetailActions } from "../../apps/admin/app/protected/classes/[id]/components/class-detail-actions";
import { RecoverReport } from "../../apps/metaverse/components/FinalReport";
const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
function Fixture() {
  const [open, setOpen] = useState(false);
  const detail = new URLSearchParams(location.search).get("detail");
  const course = {
    id: "fixture",
    programType: detail && detail !== "stock" ? "metaverse" : "stock_game",
    loginMethod: "qr",
    status: detail === "setting" || detail === "ended" ? detail : "active",
    code: detail === "open" ? "OPEN" : "OX1234",
  } as const;
  return (
    <>
      {detail ? (
        <ClassDetailActions course={course} onShowQR={() => setOpen(true)} />
      ) : (
        <>
          <QueryClientProvider client={client}>
            <ClassList />
          </QueryClientProvider>
          <button onClick={() => setOpen(true)}>QR 열기</button>
        </>
      )}
      <QRDisplayModal
        isOpen={open}
        setIsOpen={setOpen}
        classId={course.id}
        className="테스트 수업"
        programType={course.programType}
      />
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  location.search === "?final-report" ? (
    <RecoverReport profileId="me" leaveReport={async () => { throw Error("Unexpected logout"); }} />
  ) : location.search === "?stock-login" ? (
    <StockLogin />
  ) : location.search === "?finance-login" ? (
    <FinanceLogin />
  ) : location.search === "?seed" ? (
    <SeedData />
  ) : location.search === "?onboarding" ? (
    <Onboarding />
  ) : (
    <Fixture />
  ),
);
