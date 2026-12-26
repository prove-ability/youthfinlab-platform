import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: 180,
          height: 180,
          borderRadius: 38,
          background: "linear-gradient(135deg, #19391F, #10B981)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg
          width="112"
          height="112"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 2C8.5 2 6 5 6 8c0 2.5 1.5 4.5 3.5 5.5V22h5v-8.5C16.5 12.5 18 10.5 18 8c0-3-2.5-6-6-6z"
            fill="white"
            opacity="0.96"
          />
          <path
            d="M9.5 13.5C7 12 5 9.5 5 7c0-1 .2-2 .6-2.8C3.5 5.5 2 7.5 2 10c0 3 2 5.5 5 6.5l2.5-3z"
            fill="#FDE68A"
            opacity="0.9"
          />
        </svg>
      </div>
    ),
    { ...size },
  );
}
