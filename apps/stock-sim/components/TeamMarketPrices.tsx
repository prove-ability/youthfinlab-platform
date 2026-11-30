import { assets, market } from "@repo/db/team-market";

export function TeamMarketPrices({ round }: { round: number }) {
  const history = market.slice(0, round + 1);
  return (
    <section>
      <h2>시장 가격 추이</h2>
      <p>가상 ETF 지수 · 시작값 100</p>
      <div className="space-y-2">
        {assets.slice(0, 4).map((asset, i) => {
          const prices = history.map((day) => day.prices[i]!);
          return (
            <figure className="rounded-lg border p-3" key={asset}>
              <figcaption>
                {asset} · {prices.join(" → ")}
              </figcaption>
              <svg
                viewBox="0 0 200 50"
                width="100%"
                height="50"
                aria-hidden="true"
              >
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  points={prices
                    .map((p, j) => [5 + 47 * j, 48 - (p - 85) * 1.5].join(","))
                    .join(" ")}
                />
                {prices.map((p, j) => (
                  <circle
                    key={j}
                    cx={5 + 47 * j}
                    cy={48 - (p - 85) * 1.5}
                    r="2.5"
                  />
                ))}
              </svg>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
