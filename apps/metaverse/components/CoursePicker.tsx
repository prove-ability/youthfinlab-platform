import { useId } from "react";
import { GRADE_TRACK_META, type GradeTrack } from "@repo/utils/metaverse";

const courseIcons = {
  elementary: "wallet",
  middle: "coins",
  high: "shield",
} satisfies Record<GradeTrack, string>;

type CoursePickerProps = {
  value: GradeTrack;
  onChange: (track: GradeTrack) => void;
  accountLogin: boolean;
};

export function CoursePicker({
  value,
  onChange,
  accountLogin,
}: CoursePickerProps) {
  const prefix = useId();
  const selected = GRADE_TRACK_META[value];

  return (
    <fieldset
      className="@container min-w-0"
      aria-describedby={`${prefix}-hint`}
    >
      <legend className="text-xl font-bold tracking-tight text-[#1A1D23]">
        어떤 주제로 시작할까요?
      </legend>
      <p className="mt-1 text-balance text-sm leading-relaxed text-[#52605B]">
        관심 있는 금융 주제를 선택하고 직접 경험해 보세요.
      </p>

      <div className="mt-4 grid gap-2.5">
        {Object.values(GRADE_TRACK_META).map((course) => {
          const id = `${prefix}-${course.id}`;
          const active = value === course.id;
          return (
            <div key={course.id} className="relative">
              <input
                type="radio"
                name="gradeTrack"
                id={id}
                value={course.id}
                checked={active}
                onChange={() => onChange(course.id)}
                aria-labelledby={`${id}-name`}
                aria-describedby={`${id}-description`}
                className="peer absolute top-4 right-3 size-[1.125rem] cursor-pointer accent-[#18754D] @sm:top-[1.375rem] @sm:right-4"
              />
              <label
                htmlFor={id}
                className={`grid cursor-pointer grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-2 gap-y-1 rounded-[14px] border p-3 tracking-[-0.02em] transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#115437] @min-[19rem]:grid-cols-[3rem_minmax(0,1fr)] @min-[19rem]:gap-x-3 @sm:grid-cols-[3.5rem_minmax(0,1fr)] @sm:gap-x-4 @sm:p-4 ${
                  active
                    ? "border-[#1C8254] bg-[#F1FAF5] ring-1 ring-inset ring-[#1C8254]"
                    : "border-[#DCE3E0] bg-white hover:border-[#89BBA4] hover:bg-[#FAFCFB]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="aspect-square w-full bg-contain bg-center bg-no-repeat @min-[19rem]:row-span-2"
                  style={{
                    backgroundImage: `url(/courses/${courseIcons[course.id]}.svg)`,
                  }}
                />
                <span
                  id={`${id}-name`}
                  className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pr-6 @sm:gap-x-2.5"
                >
                  <strong className="text-base font-bold @sm:text-lg">
                    {course.shortLabel}
                  </strong>
                  <span
                    className={`text-[0.8125rem] font-semibold @sm:text-sm ${active ? "text-[#166942]" : "text-[#4D5A56]"}`}
                  >
                    {course.subtitle}
                  </span>
                </span>
                <span
                  id={`${id}-description`}
                  className="col-span-full text-balance text-[0.8125rem] leading-relaxed text-[#4B5563] @min-[19rem]:col-start-2 @sm:text-sm"
                >
                  {course.description}
                </span>
              </label>
            </div>
          );
        })}
      </div>

      <output
        aria-atomic="true"
        className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-xl bg-[#F4F6F5] px-3 py-3 text-[0.8125rem] text-[#4B5563] tabular-nums @sm:px-5 @sm:text-sm"
      >
        <span>
          시작 자금{" "}
          <strong className="ml-1 text-[#1A1D23]">
            {selected.startingCash / 10000}만 원
          </strong>
        </span>
        <span>
          저축 이자{" "}
          <strong className="ml-1 text-[#156A45]">
            {selected.interestType === "simple" ? "단리" : "복리"}{" "}
            {Math.round(selected.baseInterestRate * 100)}%
          </strong>
        </span>
      </output>
      <p
        id={`${prefix}-hint`}
        className="mt-2 text-center text-[0.8125rem] leading-relaxed text-[#58655F]"
      >
        {accountLogin
          ? "처음 입장할 때만 선택한 코스와 시작 자금이 적용됩니다."
          : "입장 후에도 코스를 바꿀 수 있어요."}
      </p>
    </fieldset>
  );
}
