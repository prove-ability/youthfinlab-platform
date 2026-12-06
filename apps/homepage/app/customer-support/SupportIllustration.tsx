const paper = "fill-background";
const wash = "fill-primary/15";
const ink = "stroke-primary";

const drawings = {
  hours: (
    <>
      <path d="m25 49-3 6m33-6 4 6M19 56h44" />
      <path
        className={wash}
        d="M23 48q-3-1-3-5V27a21 21 0 0 1 42 0v17q0 5-5 5Z"
      />
      <circle cx="41" cy="28" r="15" className={paper} />
      <path d="M41 15v2m13 11h-2M41 41v-2m-13-11h2" />
      <path className={ink} strokeWidth="2.5" d="M41 17v11l-8-5" />
      <circle cx="41" cy="28" r="1.6" fill="currentColor" />
    </>
  ),
  diagnosis: (
    <g transform="rotate(-7 40 32)">
      <path className={wash} d="M18 9h37v45H18z" />
      <path className={paper} d="M14 6h37v45H14z" />
      <path d="M20 14h19m-19 7h14m-14 7h8m-8 8h7" />
      <circle cx="44" cy="34" r="12" className={paper} />
      <circle cx="44" cy="34" r="9" className={wash} />
      <path className={ink} d="m38 35 4-4 3 2 5-5" />
      <path d="m52 43 3 3m-1 1 3-3 11 10-4 4z" className={wash} />
    </g>
  ),
  design: (
    <>
      <path className={paper} d="m9 19 19-6 18 5 18-6v35l-18 6-18-5-19 6z" />
      <path d="M28 14v33m18-28v33" strokeDasharray="2 3" />
      <path className={ink} d="m15 28 7-2m-7 7 6-2m12-2 8 2m-8 4 6 2" />
      <g transform="rotate(32 55 23)">
        <path className={wash} d="M52 5h6v28l-3 7-3-7z" />
        <path d="M52 10h6m-6 22h6m-3-22v21m-1 6 1 3 1-3" />
      </g>
    </>
  ),
  class: (
    <>
      <path className={paper} d="M21 9h47v28H21z" />
      <path d="M18 8h53M20 38h50m-25 0v6" />
      <path className={ink} d="M29 27v-5m6 5v-9m6 9V15m8 2h12m-12 6h8" />
      <circle cx="18" cy="30" r="5" className={wash} />
      <path className={paper} d="M8 51v-8q0-7 9-7l6 2 8-6 3 4-10 9-4-2v9z" />
      <circle cx="43" cy="45" r="4" className={paper} />
      <circle cx="60" cy="45" r="4" className={paper} />
      <path
        className={wash}
        d="M36 57v-3q0-5 7-5t7 5v3zm17 0v-3q0-5 7-5t7 5v3z"
      />
    </>
  ),
  report: (
    <g transform="rotate(5 40 32)">
      <path className={wash} d="M20 10h39v46H20z" />
      <path className={paper} d="M16 6h32l8 8v38H16z" />
      <path d="M48 6v9h8m-34 0h16m-16 5h10m-10 16h24" />
      <path className={ink} d="m23 32 6-5 6 2 9-8" />
      <path d="M22 42h13m-13 4h9" />
      <circle cx="55" cy="43" r="9" className={wash} />
      <path className={ink} d="m51 43 3 3 5-7" />
    </g>
  ),
};

export default function SupportIllustration({
  kind,
  className,
}: {
  kind: keyof typeof drawings;
  className: string;
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 80 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {drawings[kind]}
    </svg>
  );
}
