import { assets, market } from "@repo/db/team-market";

// Historical observations precede the opening valuation and never settle trades.
const priorPrices = [
  [91, 97, 106, 88],
  [94, 95, 105, 90],
  [93, 98, 104, 94],
  [97, 101, 102, 93],
  [102, 99, 103, 96],
  [104, 98, 101, 98],
];
const bulletins = [
  [
    [
      "통화정책",
      "중앙은행, 물가 압력이 임금으로 번지는지 주시",
      "소비자물가 상승률이 4.2%에 이르자 중앙은행은 다음 회의에서 추가 긴축을 검토하겠다고 밝혔다. 금리가 오르면 기존 고정금리 채권의 매력은 낮아진다. 다만 채권 지수는 이미 개장 전부터 하락했다. 정책 우려가 가격에 얼마나 반영됐을까?",
    ],
    [
      "산업 현장",
      "수출업체 주문은 늘지만 수입 부품값도 상승",
      "해외 주문이 늘어난 수출기업들은 생산을 유지하고 있다. 반면 수입 부품을 많이 쓰는 업체들은 원가 상승분을 판매가에 반영하기 어렵다고 전했다. 같은 국내 주식 안에서도 환율의 영향은 엇갈린다.",
    ],
  ],
  [
    [
      "에너지",
      "선적 지연으로 원자재 재고가 빠르게 감소",
      "항만 적체로 납품이 늦어지면서 제조업체가 현물 구매를 늘렸다. 원자재 지수는 개장 때의 100에서 112로 올랐다. 공급 부족이 이어질 경우와 물류가 정상화될 경우를 나눠 볼 시점이다.",
    ],
    [
      "기업 실적",
      "금리 인상 뒤 내수업체가 투자 일정을 재검토",
      "기준금리가 3.5%로 오르자 차입 비중이 높은 업체들이 증설을 미루고 있다. 달러 매출이 있는 수출업체에는 원화 약세가 일부 완충 역할을 한다. 국내외 주식의 하락 폭을 비교해 보자.",
    ],
  ],
  [
    [
      "경기",
      "공장 신규 주문 감소에 재고 조정 시작",
      "유통업체의 발주 축소가 제조업으로 번지고 있다. 원자재 확보를 서두르던 기업들도 구매량을 줄였다. 물가 둔화가 비용 부담을 덜지만, 판매량 감소가 더 클 수 있다.",
    ],
    [
      "채권시장",
      "금리는 그대로인데 채권 가격은 반등",
      "기준금리는 3.5%에 머물렀지만 경기 둔화로 안전자산을 찾는 수요가 늘었다. 채권 지수가 95에서 104로 오르는 동안 국내 주식은 추가 하락했다. 이 움직임이 계속될 조건은 무엇일까?",
    ],
  ],
  [
    [
      "통화정책",
      "물가 둔화로 긴축 완화, 주식과 채권 동반 상승",
      "물가 상승률이 2.4%로 낮아지고 기준금리는 3.0%가 됐다. 할인율과 자금 조달 부담이 줄어들 것이라는 기대가 자산 가격을 밀어 올렸다. 가격 반등과 기업 이익 회복의 시점은 다를 수 있다.",
    ],
    [
      "외환",
      "원화 강세에 수출업체·수입업체 전망 엇갈려",
      "달러당 환율이 1,390원에서 1,320원으로 내렸다. 수입 원가는 줄어들지만 달러 매출을 원화로 바꿔 받는 수출업체에는 부담이다. 해외 주식의 원화 평가액에도 환율이 영향을 준다.",
    ],
  ],
  [
    [
      "산업 현장",
      "수출 주문 회복이 주식 반등으로 이어져",
      "기업들의 출하량이 늘며 국내 주식 지수가 111에 도달했다. 국내 주식 비중을 늘린 시점에 따라 팀마다 회복의 효과가 달랐다. 이전 라운드의 결정과 실제 평가액을 비교해 보자.",
    ],
    [
      "자산배분",
      "경기 회복 국면에서 채권과 원자재 방향 갈려",
      "원자재 수요가 살아나 가격이 반등한 반면 채권 지수는 직전보다 낮아졌다. 어떤 자산이 하락 구간의 손실을 줄였고 어떤 자산이 회복에 기여했는지 회고할 수 있다.",
    ],
  ],
];

export function TeamMarketPrices({ round }: { round: number }) {
  const prices = [
    ...priorPrices,
    ...market.slice(0, round + 1).map((day) => day.prices),
  ];
  const periods = prices.map((_, i) =>
    i < priorPrices.length
      ? priorPrices.length - i + "주 전"
      : i === priorPrices.length
        ? "개장"
        : i - priorPrices.length + "R 마감",
  );
  const last = prices.length - 1;
  const colors = ["#246549", "#3a5c93", "#896416", "#90543f"];
  const y = (v: number) => 12 + (115 - v) * 3;
  const x = (i: number) => 32 + (226 * i) / last;
  return (
    <>
      <section className="market-desk">
        <h2>자산별 가격 차트</h2>
        <p>
          교육용 가상 지수 · 원화 기준 · 개장가 100. 네 차트의 세로축은
          같습니다.
        </p>
        <div className="market-plots">
          {assets.slice(0, 4).map((name, j) => {
            const now = prices[last]![j]!,
              before = prices[last - 1]![j]!,
              change = (now / before - 1) * 100;
            return (
              <figure key={name}>
                <figcaption>
                  <strong>{name}</strong>
                  <span>
                    {now} · 직전 대비 {change >= 0 ? "+" : ""}
                    {change.toFixed(1)}%
                  </span>
                </figcaption>
                <svg
                  viewBox="0 0 270 129"
                  role="img"
                  aria-label={
                    name + " 지수 추이. 상세 수치는 아래 가격표에서 확인"
                  }
                >
                  {[90, 100, 110].map((t) => (
                    <g key={t}>
                      <line
                        x1="32"
                        x2="258"
                        y1={y(t)}
                        y2={y(t)}
                        stroke="#ccd4ca"
                        strokeDasharray={t === 100 ? "4 2" : "2 4"}
                      />
                      <text x="1" y={y(t) + 4}>
                        {t}
                      </text>
                    </g>
                  ))}
                  <polyline
                    points={prices
                      .map((p, i) => [x(i), y(p[j]!)].join(","))
                      .join(" ")}
                    fill="none"
                    stroke={colors[j]}
                    strokeWidth="3"
                  />
                  {prices.map((p, i) => (
                    <circle
                      key={i}
                      cx={x(i)}
                      cy={y(p[j]!)}
                      r={i === last ? 4 : 2}
                      fill={colors[j]}
                    />
                  ))}
                  <text x="32" y="120">
                    6주 전
                  </text>
                  <text x="258" y="120" textAnchor="end">
                    {periods[last]}
                  </text>
                </svg>
              </figure>
            );
          })}
        </div>
        <details>
          <summary>기간별 가격표 보기</summary>
          <table>
            <caption>개장가 100 기준 지수</caption>
            <thead>
              <tr>
                {["시점", "국내 주식", "해외 주식", "채권", "원자재"].map(
                  (s) => (
                    <th scope="col" key={s}>
                      {s}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {prices.map((p, i) => (
                <tr key={i}>
                  <th scope="row">{periods[i]}</th>
                  {p.slice(0, 4).map((v, j) => (
                    <td key={j}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>
      <section className="market-desk">
        <h2>시장 뉴스</h2>
        <p>
          시뮬레이션 편집부 · {round === 4 ? "최종 정산" : round + 1 + "라운드"}{" "}
          가상 기사
        </p>
        {bulletins[round]!.map(([beat, title, body]) => (
          <article key={title}>
            <small>{beat}</small>
            <h3>{title}</h3>
            <p>{body}</p>
          </article>
        ))}
      </section>
    </>
  );
}
