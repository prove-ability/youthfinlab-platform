"use client";

interface InfoBannerProps {
  icon?: string;
  title: string;
  description: string;
  onClose?: () => void;
}

export default function InfoBanner({
  icon = "👆",
  title,
  description,
  onClose,
}: InfoBannerProps) {
  return (
    <div className="game-tip rounded-2xl bg-emerald-50 px-4 py-3 mb-4">
      <div className="flex items-start gap-3">
        <div className="text-lg flex-shrink-0">{icon}</div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-emerald-900">
            {title}
          </p>
          <p className="text-sm leading-relaxed text-slate-600">
            {description}
          </p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            type="button"
            aria-label="안내 닫기"
            className="text-[var(--yfl-forest)] text-xl flex-shrink-0 min-w-10 min-h-10"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}
