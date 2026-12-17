"use client";

import { track } from "@/lib/analytics";
import { createContext, useContext, useState, useRef } from "react";
import Image from "next/image";
import sprout from "@repo/brand/assets/sprout-felt.webp";
import * as ChannelService from "@channel.io/channel-web-sdk-loader";
import Button from "../ui/Button";

const Chat = createContext<{ open: () => void; pending: boolean } | null>(null);
export function useChat() {
  const chat = useContext(Chat);
  if (!chat) throw Error("Missing ChannelTalkProvider");
  return chat;
}

export default function ChannelTalkProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const chatReady = useRef(false);

  const loading = useRef(false);
  const [pending, setPending] = useState(false);
  function open() {
    if (loading.current) return;
    const start = location.href;
    const pluginKey = process.env.NEXT_PUBLIC_CHANNEL_PLUGIN_KEY;
    function fallback() {
      track("inquiry_click");
      if (location.pathname === "/education-inquiry") {
        document.getElementById("name")?.focus();
      } else location.assign("/education-inquiry");
    }
    if (!pluginKey) return fallback();
    track("contact_chat_click");
    loading.current = true;
    setPending(true);
    let finished = false;
    const timeout = window.setTimeout(() => finish(false), 6000);
    function finish(ok: boolean) {
      if (finished) return;
      finished = true;
      window.clearTimeout(timeout);
      loading.current = false;
      setPending(false);
      chatReady.current = ok;
      if (location.href !== start) return;
      if (ok) {
        try {
          ChannelService.showMessenger();
          return;
        } catch {
          chatReady.current = false;
        }
      }
      fallback();
    }
    if (chatReady.current) return finish(true);
    try {
      ChannelService.loadScript();
      ChannelService.boot(
        { pluginKey, hideChannelButtonOnBoot: true },
        (error) => finish(!error)
      );
    } catch {
      finish(false);
    }
  }
  return (
    <Chat.Provider value={{ open, pending }}>
      {children}
      <Button
        asChild
        id="custom-button-2"
        size="lg"
        className="fixed bottom-5 right-4 md:bottom-8 md:right-8 z-50 animate-pulse-slow rounded-full pl-3 pr-5 shadow-lg transition-shadow [animation-duration:6s] hover:animate-none hover:shadow-xl"
      >
        <a
          href="/education-inquiry"
          aria-busy={pending}
          onClick={(event) => {
            if (
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            )
              return;
            event.preventDefault();
            open();
          }}
        >
          <Image
            src={sprout}
            alt=""
            width={28}
            height={28}
            className="h-7 w-7 shrink-0 rounded-full bg-[#FFF8E9] p-0.5"
          />
          <span className="relative text-base font-semibold">
            <span className="absolute -right-1 -top-1 flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping-slow rounded-full bg-destructive/50 opacity-75 [animation-duration:4s]"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-destructive"></span>
            </span>
            {pending ? "상담 연결 중…" : "1:1 교육문의"}
          </span>
        </a>
      </Button>
    </Chat.Provider>
  );
}
