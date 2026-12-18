import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getStockHistory } from "@/actions/stockHistory";

export default function TradePriceChart({
  stockId,
  currentDay,
}: {
  stockId: string;
  currentDay: number;
}) {
  const gradient = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const { data, isPending } = useQuery({
    queryKey: ["tradePriceHistory", stockId, currentDay],
    queryFn: () => getStockHistory(stockId),
    retry: false,
  });

  const points =
    data?.priceHistory.filter(({ day }) => day <= currentDay) ?? [];
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) {
    return (
      <p className="mb-3 text-center text-sm text-gray-600" role="status">
        {isPending
          ? "주가를 불러오는 중이에요"
          : "주가 기록을 불러오지 못했어요"}
      </p>
    );
  }

  const prices = points.map(({ price }) => price);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const index = Math.min(selected ?? points.length - 1, points.length - 1);
  const active = points[index] ?? last;
  const previous = points[index - 1];
  const delta = previous ? active.price - previous.price : 0;
  const rate = previous?.price ? (delta / previous.price) * 100 : 0;
  const x = (i: number) =>
    points.length === 1 ? 150 : 8 + (284 * i) / (points.length - 1);
  const y = (price: number) =>
    high === low ? 45 : 78 - (66 * (price - low)) / (high - low);
  const line = points.map(({ price }, i) => `${x(i)},${y(price)}`).join(" ");
  const label = `Day ${active.day} · ${active.price.toLocaleString()}원`;

  return (
    <figure className="mb-4 text-[13px] text-gray-600">
      <figcaption className="flex items-center justify-between gap-1 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-emerald-50 px-2 py-1 font-bold text-emerald-800">
            Day {active.day}
          </span>
          <strong className="text-lg tabular-nums text-gray-900">
            {active.price.toLocaleString()}원
          </strong>
        </div>
        {previous?.price ? (
          <span
            className={
              delta > 0
                ? "text-rose-700"
                : delta < 0
                  ? "text-blue-700"
                  : "text-gray-600"
            }
          >
            이전 대비 {delta > 0 ? "+" : ""}
            {rate.toFixed(2)}%
          </span>
        ) : (
          <span>시작 가격</span>
        )}
      </figcaption>
      <div className="relative rounded-lg order-chart">
        <svg
          viewBox="0 0 300 90"
          preserveAspectRatio="none"
          className="w-full h-28"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="#10b981" stopOpacity=".32" />
              <stop offset="1" stopColor="#10b981" stopOpacity=".01" />
            </linearGradient>
          </defs>
          <path
            d="M8 12H292 M8 45H292 M8 78H292"
            stroke="#e5e7eb"
            strokeDasharray="3 4"
          />
          {points.length > 1 && (
            <>
              <polygon
                points={`8,90 ${line} 292,90`}
                fill={`url(#${gradient})`}
              />
              <polyline
                points={line}
                fill="none"
                stroke="#008563"
                strokeWidth="2.6"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </>
          )}
          <g transform={`translate(${x(index)} 0)`}>
            <path d="M0 2V88" stroke="#047857" strokeDasharray="3 3" />
            <circle cy={y(active.price)} r="8" fill="#059669" opacity=".2" />
            <circle
              cy={y(active.price)}
              r="5"
              fill="#047857"
              stroke="white"
              strokeWidth="2"
            />
          </g>
        </svg>
        <div className="flex justify-between text-xs">
          <span>Day {first.day}</span>
          {points.length > 1 && <span>Day {last.day}</span>}
        </div>
        {points.length > 1 && (
          <input
            type="range"
            min={0}
            max={points.length - 1}
            value={index}
            aria-label="날짜별 주가"
            aria-valuetext={label}
            onChange={(event) => setSelected(event.currentTarget.valueAsNumber)}
            className="absolute inset-0 m-0 h-full w-full cursor-crosshair touch-pan-y opacity-0"
          />
        )}
      </div>
      <div className="mt-1 flex justify-between">
        <span>최저 {low.toLocaleString()}원</span>
        <span>최고 {high.toLocaleString()}원</span>
      </div>
      <table className="sr-only">
        <caption>날짜별 주가</caption>
        <tbody>
          {points.map(({ day, price }) => (
            <tr key={day}>
              <th scope="row">Day {day}</th>
              <td>{price.toLocaleString()}원</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
