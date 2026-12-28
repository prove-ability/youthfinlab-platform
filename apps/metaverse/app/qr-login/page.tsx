import { verifyQRToken } from "@/actions/qr-auth";
import { EntryClient } from "@/components/EntryClient";

export default async function QrLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; classId?: string }>;
}) {
  const { token, classId } = await searchParams;

  if (typeof token !== "string" || typeof classId !== "string" || !token || !classId) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-emerald-50 p-4">
        <div className="max-w-md rounded-2xl border bg-white p-6 text-center shadow-lg">
          <h1 className="text-xl font-bold text-slate-900">
            유효하지 않은 QR 링크입니다
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            강사님이 보여주신 최신 QR 코드를 다시 스캔해 주세요.
          </p>
          <a href="/" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#107552] px-5 font-semibold text-white">
            핀플레이로 돌아가기
          </a>
        </div>
      </main>
    );
  }

  const verification = await verifyQRToken(token, classId);

  if (!verification.success) {
    const reasonText = {
      invalid_class: "유효한 메타버스 수업이 아닙니다.",
      invalid_token: "QR 코드 토큰이 올바르지 않습니다.",
      expired_token: "QR 코드가 만료되었습니다. 강사님께 새 QR을 요청해 주세요.",
      class_not_active: "수업이 아직 시작되지 않았거나 종료되었습니다.",
    }[verification.reason];

    return (
      <main className="flex min-h-dvh items-center justify-center bg-emerald-50 p-4">
        <div className="max-w-md rounded-2xl border bg-white p-6 text-center shadow-lg">
          <h1 className="text-xl font-bold text-rose-700">입장할 수 없어요</h1>
          <p className="mt-2 text-sm text-slate-600">{reasonText}</p>
          <a href="/" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#107552] px-5 font-semibold text-white">
            핀플레이로 돌아가기
          </a>
        </div>
      </main>
    );
  }

  return (
    <EntryClient
      initialClassCode=""
      initialClass={{ name: verification.className, code: "", loginMethod: "qr", program: verification.program }}
      qr={{ classId: verification.classId, token }}
    />
  );
}
