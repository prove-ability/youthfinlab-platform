import { useEffect, useState, type ReactNode } from "react";
import { COMPANY } from "@repo/brand";
import { ArrowLeft, Moon, Sun } from "lucide-react";
import styles from "./ProgramHeader.module.css";

type HeaderProps = {
  ready: boolean;
  onEnter: () => void;
};

const preference = "finplay:program-theme";

// Scope the homepage palette to the public page. The wardrobe and the campus
// manage their own colors, including controls over the rendered game.
export function ProgramLanding({ children, ...actions }: HeaderProps & { children: ReactNode }) {
  const [theme, setTheme] = useState<"light" | "dark" | undefined>();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(preference);
      if (saved === "light" || saved === "dark") setTheme(saved);
    } catch {
      // Private browsing still allows a temporary override.
    }
  }, []);

  function toggleTheme() {
    const system = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    const next = (theme ?? system) === "dark" ? "light" : "dark";
    setTheme(next === system ? undefined : next);
    try {
      if (next === system) window.localStorage.removeItem(preference);
      else window.localStorage.setItem(preference, next);
    } catch {
      // The selection remains in effect while this screen is mounted.
    }
  }

  return (
    <div className={styles.landing} data-theme={theme}>
      <ProgramHeader {...actions} onToggle={toggleTheme} />
      {children}
    </div>
  );
}

export function ProgramHeader({ onEnter, ready, onToggle }: Partial<HeaderProps> & { onToggle?: () => void }) {
  return (
    <header className={styles.header}>
      <div className={styles.row}>
        <a className={styles.brand} href={COMPANY.url} aria-label="유스핀랩 홈페이지">
          {COMPANY.wordmark}
        </a>
        <a className={styles.product} href={onEnter ? "#intro" : "/"}>
          핀플레이
        </a>
        {onEnter ? (
          <>
            <nav aria-label="핀플레이 안내">
              <a href="#program">프로그램 안내</a>
              <a href="#preview">플레이 미리보기</a>
              <a href={`${COMPANY.url}/education-inquiry`}>교육 문의</a>
            </nav>
            <button
              type="button"
              disabled={!ready}
              onClick={(event) => {
                // Give WebKit a return target when the dialog closes.
                event.currentTarget.focus({ preventScroll: true });
                onEnter();
              }}
              aria-haspopup="dialog"
              className={styles.entry}
            >
              수업 코드로 입장
            </button>
            <button type="button" onClick={onToggle} className={styles.toggle} aria-label="테마 변경">
              <Sun size={17} className={styles.sun} aria-hidden="true" />
              <Moon size={17} className={styles.moon} aria-hidden="true" />
            </button>
          </>
        ) : (
          <a className={styles.back} href="/">
            <ArrowLeft aria-hidden="true" size={16} />
            프로그램 안내
          </a>
        )}
      </div>
    </header>
  );
}
