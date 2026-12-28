import { COMPANY } from "@repo/brand";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import styles from "./ProgramHeader.module.css";

export function ProgramHeader({ onEnter, ready }: { onEnter?: () => void; ready?: boolean }) {
  return (
    <header className={styles.header}>
      <div className={styles.row}>
        <a className={styles.brand} href={onEnter ? "#intro" : "/"} aria-label="유스핀랩 핀플레이">
          <span>{COMPANY.wordmark}</span>
          <i aria-hidden="true" />
          핀플레이
        </a>
        {onEnter ? (
          <>
            <nav aria-label="핀플레이 안내">
              <a href="#program">프로그램 안내</a>
              <a href="#preview">플레이 미리보기</a>
              <a href={`${COMPANY.url}/education-inquiry`} target="_blank" rel="noopener noreferrer">
                교육 문의
              </a>
            </nav>
            <button
              type="button"
              disabled={!ready}
              onClick={(event) => {
                // WebKit doesn't focus buttons on a pointer click. Give the dialog a return target.
                event.currentTarget.focus({ preventScroll: true });
                onEnter();
              }}
              aria-haspopup="dialog"
              className={styles.entry}
            >
              <LockKeyhole aria-hidden="true" size={17} />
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
