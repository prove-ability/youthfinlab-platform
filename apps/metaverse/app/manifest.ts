import type { MetadataRoute } from "next";
import { COMPANY } from "@repo/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${COMPANY.wordmark} | 핀플레이`,
    short_name: "핀플레이",
    description:
      "학교 수업부터 기업 연수·워크숍까지 3D 캐릭터로 금융 퀴즈와 자산 운용을 체험하는 youthfinlab 인터랙티브 금융 플레이그라운드",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#FFFFFF",
    icons: [
      {
        src: "/icon",
        sizes: "32x32",
        type: "image/png",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
