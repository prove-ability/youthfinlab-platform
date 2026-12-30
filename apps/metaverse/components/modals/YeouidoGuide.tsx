"use client";

import Image from "next/image";
import { DialogModal } from "@/components/ui/DialogModal";
import { company, districtZones, station } from "@/lib/yeouido";
import { WORLD_WIDTH, WORLD_HEIGHT, type TownZoneId, type Point2D } from "@repo/utils/metaverse";
import styles from "./YeouidoGuide.module.css";

export type Destination = { point: Point2D; openZone?: TownZoneId };
export function YeouidoGuide({
  completed,
  onWalk,
  onClose,
}: {
  completed: readonly string[];
  onWalk: (target: Destination) => void;
  onClose: () => void;
}) {
  const places = districtZones.map((z) => {
    const { x, y, width, height } = z.triggerRect;
    const point = { x: x + width / 2, y: y + height / 2 };
    return {
      label: z.label,
      topic: z.subtitle,
      left: (100 * point.x) / WORLD_WIDTH,
      top: z.id === "ox_plaza" ? 52 : (100 * point.y) / WORLD_HEIGHT - 7,
      done: z.id !== "ox_plaza" && completed.includes(company[z.id]),
      destination: { point, openZone: z.id === "ox_plaza" ? undefined : z.id },
    };
  });
  places.push(
    {
      label: "한강 산책로",
      topic: "생각 나누기",
      left: 50,
      top: 24,
      done: false,
      destination: { point: { x: 960, y: 398 }, openZone: undefined },
    },
    {
      label: "여의도역",
      topic: "출발 지점",
      left: 50,
      top: 87,
      done: false,
      destination: { point: station, openZone: undefined },
    },
  );
  return (
    <DialogModal
      open
      onClose={onClose}
      title="여의도 금융지구"
      maxWidthClass="max-w-3xl"
      subtitle="장소를 누르면 캐릭터가 걸어갑니다. 방향을 조작하면 자동 이동이 멈춰요."
    >
      <div className={styles.map}>
        <Image
          src="/program/yeouido.webp"
          width={1585}
          height={992}
          alt="중앙 OX 광장을 둘러싼 금융회사 네 곳과 여의도역에서 한강으로 이어지는 길"
          unoptimized
          loading="eager"
        />
        {places.map((p) => (
          <button
            type="button"
            key={p.label}
            style={{ left: p.left + "%", top: p.top + "%" }}
            data-done={p.done || undefined}
            onClick={() => onWalk(p.destination)}
          >
            <span>
              {p.done && "✓ "}
              {p.label}
            </span>
            <span className="sr-only">
              {" "}
              {p.topic} {p.done ? "완료" : ""}
            </span>
          </button>
        ))}
      </div>
      <div className={styles.caption}>
        <strong>한강 행사 준비 · {completed.length}/4</strong>
        <p>
          {completed.length === 4
            ? "탐방을 마쳤어요. OX 광장에서 퀴즈를 풀고 한강 산책로에서 서로의 선택을 이야기해 보세요."
            : "은행, 증권사, 보험사, 카드사에서 가상 예산 30만 원을 관리해 보세요. 순서는 자유예요."}
        </p>
      </div>
    </DialogModal>
  );
}
