import type { MetadataRoute } from "next";
import { COMPANY } from "@repo/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${COMPANY.name} | 유스핀 타운`,
    short_name: "유스핀 타운",
    description:
      "초·중·고 학생이 2D 메타버스 타운에서 금융 퀴즈, 저축·이자, 합리적 소비를 체험하는 용돈 교육 웹앱",
    start_url: "/",
    display: "standalone",
    background_color: "#f0fdf4",
    theme_color: "#19391F",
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
