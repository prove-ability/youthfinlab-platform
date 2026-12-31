"use client";

import { Suspense } from "react";
import { LoadingState } from "@repo/ui/async-state";
import {
  IconCalculator,
  IconChartLine,
  IconChecklist,
  IconDashboard,
  IconFileAi,
  IconInnerShadowTop,
  IconListDetails,
  IconMap2,
  IconUsers,
} from "@tabler/icons-react";
import { UserButton } from "@stackframe/stack";
import { NavMain } from "@/components/nav-main";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

const navGroups = [
  {
    label: "공통",
    items: [
      {
        title: "Dashboard",
        url: "protected/dashboard",
        icon: IconDashboard,
      },
      {
        title: "고객사 관리",
        url: "protected/clients",
        icon: IconListDetails,
      },
      {
        title: "클래스 관리",
        url: "protected/classes",
        icon: IconUsers,
      },
    ],
  },
  {
    label: "주식 투자 게임",
    items: [
      {
        title: "주식 관리",
        url: "protected/stock-management",
        icon: IconChartLine,
      },
      {
        title: "게임 관리",
        url: "protected/game-management",
        icon: IconFileAi,
      },
    ],
  },
  {
    label: "재무 시뮬레이션",
    items: [
      {
        title: "시뮬레이션 관리",
        url: "protected/finance-sim",
        icon: IconCalculator,
      },
    ],
  },
  {
    label: "핀플레이",
    items: [
      {
        title: "메타버스 수업 관리",
        url: "protected/metaverse",
        icon: IconMap2,
      },
      {
        title: "메타버스 퀴즈 관리",
        url: "protected/metaverse/quizzes",
        icon: IconChecklist,
      },
    ],
  },
];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              className="data-[slot=sidebar-menu-button]:!p-1.5"
            >
              <a href="/protected/dashboard">
                <IconInnerShadowTop className="!size-5" />
                <span className="text-base font-semibold">유스핀랩</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain groups={navGroups} />
      </SidebarContent>
      <SidebarFooter>
        {/* Hydrate the sidebar with its provider before switching to the mobile sheet. */}
        <Suspense fallback={<LoadingState compact label="계정 정보를 불러오는 중…" />}>
          <UserButton />
        </Suspense>
      </SidebarFooter>
    </Sidebar>
  );
}
