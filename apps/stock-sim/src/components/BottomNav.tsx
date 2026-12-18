"use client";

import { Home, Newspaper, TrendingUp, Trophy } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { getDashboardData } from "@/actions/dashboard";
import { getStocksForInvest } from "@/actions/stocks";
import { getClassRanking } from "@/actions/ranking";
import { getAllNews } from "@/actions/news";

const navItems = [
  { href: "/", icon: Home, label: "홈", id: "nav-home" },
  { href: "/news", icon: Newspaper, label: "뉴스", id: "nav-news" },
  { href: "/invest", icon: TrendingUp, label: "투자", id: "nav-invest" },
  { href: "/ranking", icon: Trophy, label: "랭킹", id: "nav-ranking" },
];

const MotionLink = motion.create(Link);

export function BottomNav() {
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const navigation = useRef<HTMLElement>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    const bar = navigation.current;
    if (!viewport || !bar) return;
    // The order sheet manages its own keyboard inset. Keep the page bar out of the way.
    const sync = () => {
      const typing = document.activeElement?.matches("input, textarea, [contenteditable=true]");
      bar.hidden = Boolean(typing && viewport.height < window.innerHeight - 100);
    };
    viewport.addEventListener("resize", sync);
    document.addEventListener("focusin", sync);
    document.addEventListener("focusout", sync);
    return () => {
      viewport.removeEventListener("resize", sync);
      document.removeEventListener("focusin", sync);
      document.removeEventListener("focusout", sync);
    };
  }, []);

  // Prefetch 함수
  const handlePrefetch = (href: string) => {
    switch (href) {
      case '/':
        queryClient.prefetchQuery({
          queryKey: ['dashboard'],
          queryFn: getDashboardData,
          staleTime: 30 * 1000,
        });
        break;
      case '/invest':
        queryClient.prefetchQuery({
          queryKey: ['stocks'],
          queryFn: getStocksForInvest,
          staleTime: 20 * 1000,
        });
        break;
      case '/ranking':
        queryClient.prefetchQuery({
          queryKey: ['ranking'],
          queryFn: getClassRanking,
          staleTime: 15 * 1000,
        });
        break;
      case '/news':
        queryClient.prefetchQuery({
          queryKey: ['news'],
          queryFn: getAllNews,
          staleTime: 60 * 1000,
        });
        break;
    }
  };

  return (
    <nav ref={navigation}
      className="yfl-bottom-nav fixed bottom-0 left-0 right-0 w-full max-w-xl mx-auto border-t border-yfl-divider z-40 bg-[#f8faf9]"
      role="navigation"
      aria-label="주요 네비게이션"
    >
      <div className="grid grid-cols-4 gap-1 relative">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <MotionLink
              key={item.label}
              id={item.id}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              aria-label={`${item.label} 페이지`}
              className="flex flex-col items-center justify-center w-full min-h-14 py-1.5 relative focus:outline-none focus:ring-2 focus:ring-[var(--yfl-forest)] focus:ring-offset-1"
              whileTap={{ scale: 0.95 }}
              onMouseEnter={() => handlePrefetch(item.href)}
              onPointerDown={() => handlePrefetch(item.href)}
            >
              {isActive && (
                <motion.div
                  layoutId="activeTab"
                  className="absolute inset-x-1 inset-y-0 rounded-2xl bg-emerald-50"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              )}
              <div className={`flex flex-col items-center justify-center relative z-10 ${
                isActive ? "text-emerald-800" : "text-slate-600"
              }`}>
                <item.icon className="w-6 h-6 mb-1" strokeWidth={isActive ? 2.4 : 1.75} aria-hidden="true" />
                <span className="text-xs font-semibold">{item.label}</span>
              </div>
            </MotionLink>
          );
        })}
      </div>
    </nav>
  );
}
