"use client";

import { useQuery } from "@tanstack/react-query";
import { getStudentMarketScenario } from "@/actions/marketScenario";
import Day1GuideBanner from "./Day1GuideBanner";
import Day2GuideBanner from "./Day2GuideBanner";
import InfoBanner from "./InfoBanner";
import PageHeader from "./PageHeader";

type Props = { currentDay: number; totalDays: number };

// Share the event panel's cache; never guess basic mode while its query is pending/failed.
function useGuidance({ currentDay, totalDays }: Props) {
  const query = useQuery({
    queryKey: ["student-market-scenario"],
    queryFn: getStudentMarketScenario,
    refetchInterval: 15000,
    refetchOnWindowFocus: true,
  });
  const event = query.data;
  return {
    ready: query.data !== undefined,
    event: !!event,
    day: event ? Math.max(event.day, currentDay) : currentDay,
    last: event
      ? event.ended || Math.max(event.day, currentDay) >= event.totalDays
      : totalDays > 0 && currentDay >= totalDays,
  };
}

export function HomeGuidance(props: Props) {
  const { ready, event, day, last } = useGuidance(props);
  if (!ready) return null;
  if (!event && last) return <InfoBanner icon="🏁" title="최종 투자 결과" description="수업이 끝났어요. 내 자산과 순위를 확인하고 투자 결정을 돌아보세요." />;
  if (!event)
    return (
      <>
        <Day1GuideBanner currentDay={day} />
        <Day2GuideBanner currentDay={day} />
      </>
    );
  const steps = last
    ? [
        "당시 알 수 있었던 정보와 내가 남긴 이유 돌아보기",
        "시세 변동 손익과 지원금을 구분해 확인하기",
        "다시 선택한다면 무엇을 확인할지 함께 이야기하기",
      ]
    : [
        "홈의 속보를 읽고 어떤 기업의 돈 사정이 달라질지 생각하기",
        "사거나 팔려면 투자 화면에서 주문하기. 그대로 보유하거나 현금을 남겨도 돼요.",
        "홈의 ‘선택 이유 저장’에 판단 근거 남기기. 이유를 저장해도 주식 주문은 나가지 않아요.",
        "선생님이 다음 Day로 진행하면 홈의 ‘선택과 결과 돌아보기’에서 내 판단과 가격 변화 비교하기",
      ];
  return (
    <section className="bg-white rounded-3xl p-6 shadow-sm border border-emerald-100">
      <details open={day === 1 && !last} className="mb-4 border-b border-emerald-100 pb-2">
        <summary className="min-h-12 cursor-pointer py-3 font-semibold text-emerald-900">
          처음 참여하나요? 금융위기 체험 안내
        </summary>
        <p className="mb-2 text-sm leading-relaxed text-gray-700">
          금융위기에는 은행이 대출을 줄여 기업들이 필요한 돈을 구하기 어려워질 수 있어요.
          이 수업에서는 가상 기업의 주식을 사고팔며 같은 뉴스가 기업마다 어떤 영향을 주는지 살펴봐요.
        </p>
        <p className="mb-3 text-sm leading-relaxed text-gray-700">
          예를 들어 “은행이 대출 심사를 강화한다”는 뉴스를 읽었다면, 곧 빚을 갚아야 하는 회사가
          어떤 어려움을 겪을지 생각해 보세요. 더 지켜보고 싶다면 이번에는 거래를 쉬어도 돼요.
        </p>
      </details>
      <h3 className="text-lg font-bold text-gray-900 mb-1">
        {last ? "오늘은 선택을 돌아보는 날" : "오늘의 미션"}
      </h3>
      <p className="text-sm text-gray-600 mb-5">
        {last
          ? "거래와 새 이유 작성은 마감됐어요. 수익률뿐 아니라 판단 과정도 살펴보세요."
          : "정해진 시각이 아니라 선생님의 진행에 따라 Day가 바뀌어요. 거래하지 않고 지켜보는 선택도 가능해요."}
      </p>
      <ol className="list-decimal pl-5 space-y-3 text-sm text-gray-700">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </section>
  );
}

export function InvestPageHeader(props: Props) {
  const { ready, event, last } = useGuidance(props);
  return (
    <PageHeader
      title="투자"
      description={
        !ready
          ? ""
          : event && last
            ? "최종 자산과 거래내역을 확인해보세요"
            : "뉴스를 읽고 주식을 사고팔아보세요"
      }
    />
  );
}

export function InvestGuidance(
  props: Props & {
    placement: "top" | "day";
    hasStocks: boolean;
    hasHoldings: boolean;
  },
) {
  const { ready, event, day, last } = useGuidance(props);
  if (!ready) return null;
  if (event) {
    if (props.placement === "day") return null;
    return (
      <InfoBanner
        icon={last ? "🔒" : "💡"}
        title={
          last
            ? "거래를 마치고 선택을 돌아보세요"
            : "가상 시장에서 판단을 연습해요"
        }
        description={
          last
            ? "마지막 Day에는 매수·매도할 수 없어요. 홈에서 당시 선택과 결과 해설을 살펴보고, 거래내역과 최종 자산을 확인해보세요."
            : "가격은 교육용으로 정한 가상 시나리오예요. 시장 속보와 기업 특성을 읽고 매수·매도·보유를 판단하세요. 선생님이 다음 Day로 진행하면 결과를 확인할 수 있어요."
        }
      />
    );
  }
  if (props.placement === "top")
    return (
      <>
        {last && (
          <InfoBanner
            icon="⚠️"
            title="마지막 Day에요!"
            description="게임이 종료되어 더 이상 매수/매도할 수 없어요. 최종 결과를 확인하고 랭킹을 확인해보세요!"
          />
        )}
        {!last && (
          <InfoBanner
            icon="💡"
            title="모든 가격은 원화(₩)로 표시돼요"
            description="해외 주식은 환율이 적용된 원화 가격이에요. 실제 투자와 동일한 환경에서 학습해보세요!"
          />
        )}
        {props.hasStocks && !last && (
          <InfoBanner
            icon="👆"
            title="종목 카드를 눌러보세요!"
            description="종목 카드를 클릭하면 주식을 사고팔 수 있어요. 뉴스를 읽고 현명하게 투자해보세요!"
          />
        )}
      </>
    );
  if (last) return null;
  if (day === 1)
    return (
      <InfoBanner
        icon="🎉"
        title="첫날입니다!"
        description="뉴스를 읽고 주식을 사보세요. 선생님이 다음 Day로 진행하면 결과를 확인할 수 있어요."
      />
    );
  return day >= 2 && props.hasHoldings ? (
    <InfoBanner
      icon="💡"
      title="투자 팁!"
      description="현금이 부족한가요? 내가 가진 주식을 체크해보세요! 오늘 뉴스를 읽고 불안한 종목은 정리하고, 유망한 주식에 투자해보세요!"
    />
  ) : null;
}
