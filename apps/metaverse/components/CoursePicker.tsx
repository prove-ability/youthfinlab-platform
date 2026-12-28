import { useId } from "react";
import { BookOpen, BriefcaseBusiness, GraduationCap, Layers3 } from "lucide-react";
import {
  AUDIENCE_META,
  FINPLAY_AUDIENCES,
  FINPLAY_TOPICS,
  TOPIC_META,
  topicSubtitle,
  type FinplayAudience,
  type FinplayTopic,
} from "@repo/utils/metaverse";

const icons = { spend: "wallet", save: "coins", invest: "growth", protect: "shield" };
const audienceIcons = { adult: BriefcaseBusiness, teen: GraduationCap, elementary: BookOpen };
export type TopicChoice = FinplayTopic | "all";

export function CoursePicker({
  audience, topic, onAudience, onTopic,
}: {
  audience: FinplayAudience;
  topic: TopicChoice;
  onAudience: (audience: FinplayAudience) => void;
  onTopic: (topic: TopicChoice) => void;
}) {
  const prefix = useId();
  const meta = AUDIENCE_META[audience];
  return (
    <div className="@container space-y-6 text-[#15263b]">
      <fieldset className="min-w-0">
        <legend className="text-[17px] font-bold tracking-tight">교육 대상을 선택해 주세요</legend>
        <div className="mt-3 grid grid-cols-3 gap-1.5 @sm:gap-2.5">
          {FINPLAY_AUDIENCES.map((id) => {
            const Icon = audienceIcons[id];
            const info = AUDIENCE_META[id];
            return (
              <label key={id} className="relative min-w-0 cursor-pointer">
                <input type="radio" name="audience" className="peer sr-only"
                  value={id} checked={audience === id} onChange={() => onAudience(id)}
                  aria-labelledby={prefix + id} />
                <span className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border border-[#DCE3E0] py-2 text-[#405266] transition-colors hover:border-[#82b9a0] peer-checked:border-[#126747] peer-checked:bg-[#126747] peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#123454] @md:min-h-20">
                  <span className="inline-flex flex-col items-center gap-1 @sm:flex-row @sm:gap-1.5">
                    <Icon aria-hidden="true" className="size-[18px]" />
                    <strong id={prefix + id} className="text-[15px]">{info.label}</strong>
                  </span>
                  <span className="hidden text-xs @md:block">{info.description}</span>
                </span>
              </label>
            );
          })}
        </div>
        <p className="mt-2 text-[13px] text-[#536577] @md:hidden">{meta.description}을 위한 금융 체험</p>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="text-[17px] font-bold tracking-tight">어떤 금융 주제를 경험할까요?</legend>
        <div className="mt-3 grid grid-cols-2 gap-2 @sm:gap-2.5">
          {[...FINPLAY_TOPICS, "all" as const].map((id) => {
            const integrated = id === "all";
            return (
              <label className={`relative min-w-0 cursor-pointer ${integrated ? "col-span-2" : ""}`} key={id}>
                <input type="radio" name="topic" className="peer absolute top-3 right-3 z-10 size-4 cursor-pointer accent-[#126747]"
                  value={id} checked={topic === id} onChange={() => onTopic(id)} />
                <span className={`flex h-full min-w-0 rounded-xl border border-[#DCE3E0] px-2.5 py-3 transition-colors hover:border-[#82b9a0] peer-checked:border-[#16704b] peer-checked:bg-[#F0FAF5] peer-checked:ring-1 peer-checked:ring-inset peer-checked:ring-[#16704b] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#123454] @sm:px-4 ${integrated ? "items-center justify-center gap-2 pr-9" : "flex-col gap-1 @md:flex-row @md:items-center @md:gap-3 @md:py-4"}`}>
                  {integrated ? (
                    <><Layers3 className="size-5 text-[#126747]" aria-hidden="true" />
                      <strong className="text-sm">전체 주제 통합 체험</strong></>
                  ) : (
                    <>
                      <span aria-hidden="true" className="size-10 shrink-0 bg-contain bg-center bg-no-repeat @md:size-12"
                        style={{ backgroundImage: `url(/courses/${icons[id]}.svg)` }} />
                      <span className="min-w-0 break-keep">
                        <strong className="block text-[15px] @sm:text-base">{TOPIC_META[id].label}</strong>
                        <span className="mt-0.5 block text-[0.8125rem] leading-[1.45] text-[#45576a]">{topicSubtitle(audience, id)}</span>
                      </span>
                    </>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <output aria-atomic="true" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f2f6f9] px-4 py-3 text-sm text-[#405266]">
        <span>{meta.label} · {topic === "all" ? "통합 체험" : TOPIC_META[topic].label}</span>
        <span>시작 자금 <strong className="ml-1 text-[#142d47] tabular-nums">{meta.startingCash.toLocaleString("ko-KR")}원</strong></span>
      </output>
    </div>
  );
}
