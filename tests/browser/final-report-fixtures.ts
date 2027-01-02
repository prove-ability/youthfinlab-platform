export async function getTownPageState() {
  return (await fetch("/fixture/report")).json();
}

export function ReportContents({ state }: { state: { profileId: string; cash: number } }) {
  return `최종 잔액 ${state.profileId} ${state.cash}원`;
}
