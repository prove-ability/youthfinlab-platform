import type { ReactNode } from "react";
import { COMPANY } from "@repo/brand";
import { ArrowLeft } from "lucide-react";
import styles from "./ProgramHeader.module.css";

type HeaderProps = {
  ready?: boolean;
  onEnter?: () => void;
};

export function ProgramLanding({ children, ...actions }: HeaderProps & { children: ReactNode }) {
  return (
    <div className={styles.landing}>
      <ProgramHeader {...actions} />
      {children}
    </div>
  );
}

function ProgramHeader({ onEnter, ready }: HeaderProps) {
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
