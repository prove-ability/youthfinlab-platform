import type { MetadataRoute } from "next";
import { COMPANY } from "@repo/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${COMPANY.wordmark} | 유스핀 타운`,
    short_name: "유스핀 타운",
    description:
      "학교 수업부터 기업 연수·워크숍까지 2D 메타버스에서 금융 퀴즈와 자산 운용을 체험하는 youthfinlab 게이미피케이션 플랫폼",
    start_url: "/",
    display: "standalone",
    background_color: "#F9FAFB",
    theme_color: "#101318",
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
