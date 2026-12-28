/**
 * @file 유스핀 타운 프로덕션 스모크 헬스체크 & Slack 웹훅 알림 스크립트.
 * GitHub Actions(배포 후 검증 + 30분 주기 모니터링) 및 로컬 수동 점검에서 공용으로 사용합니다.
 */
import { pathToFileURL } from "node:url";

export const DEFAULT_SMOKE_TARGETS = [
  {
    id: "metaverse_home",
    label: "유스핀 타운 메인",
    url: "https://metaverse.youthfinlab.com/",
    expectStatus: 200,
    expectText: "수업 코드로 입장",
  },
  {
    id: "metaverse_health",
    label: "유스핀 타운 DB 헬스체크",
    url: "https://metaverse.youthfinlab.com/api/health",
    expectStatus: 200,
    expectJsonOk: true,
  },
  {
    id: "metaverse_release",
    label: "유스핀 타운 릴리스 해시",
    url: "https://metaverse.youthfinlab.com/yfl-release.txt",
    expectStatus: 200,
  },
  {
    id: "admin_release",
    label: "어드민 릴리스 해시",
    url: "https://invest-game-admin.youthfinlab.com/yfl-release.txt",
    expectStatus: 200,
  },
  {
    id: "homepage_main",
    label: "유스핀랩 공식 홈페이지",
    url: "https://www.youthfinlab.com/",
    expectStatus: 200,
  },
];

/**
 * 단일 엔드포인트 헬스체크 수행.
 */
export async function checkEndpoint(target, fetchImpl = fetch, timeoutMs = 10_000) {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(target.url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "YouthFinLab-SmokeMonitor/1.0",
        Accept: target.expectJsonOk ? "application/json" : "text/html,text/plain,*/*",
      },
    });
    const latencyMs = Date.now() - startedAt;
    const bodyText = await res.text();

    if (res.status !== target.expectStatus) {
      return {
        id: target.id,
        label: target.label,
        url: target.url,
        ok: false,
        status: res.status,
        latencyMs,
        detail: `HTTP ${res.status} (expected ${target.expectStatus})`,
      };
    }

    if (target.expectText && !bodyText.includes(target.expectText)) {
      return {
        id: target.id,
        label: target.label,
        url: target.url,
        ok: false,
        status: res.status,
        latencyMs,
        detail: `응답 본문에 필수 키워드("${target.expectText}") 누락`,
      };
    }

    if (target.expectJsonOk) {
      let json;
      try {
        json = JSON.parse(bodyText);
      } catch {
        return {
          id: target.id,
          label: target.label,
          url: target.url,
          ok: false,
          status: res.status,
          latencyMs,
          detail: "유효하지 않은 JSON 응답",
        };
      }
      if (!json || json.ok !== true || json.db !== "ok") {
        return {
          id: target.id,
          label: target.label,
          url: target.url,
          ok: false,
          status: res.status,
          latencyMs,
          detail: `헬스체크 비정상 응답: ${JSON.stringify(json)}`,
        };
      }
      return {
        id: target.id,
        label: target.label,
        url: target.url,
        ok: true,
        status: res.status,
        latencyMs,
        detail: `DB ok (${json.latencyMs ?? latencyMs}ms)`,
      };
    }

    const releaseHint = target.url.endsWith("/yfl-release.txt")
      ? bodyText.trim().slice(0, 12)
      : "OK";

    return {
      id: target.id,
      label: target.label,
      url: target.url,
      ok: true,
      status: res.status,
      latencyMs,
      detail: releaseHint,
    };
  } catch (err) {
    return {
      id: target.id,
      label: target.label,
      url: target.url,
      ok: false,
      status: 0,
      latencyMs: Date.now() - startedAt,
      detail: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

export function evaluateSmokeResults(results) {
  const failed = results.filter((r) => !r.ok);
  const maxLatencyMs = results.reduce(
    (max, r) => Math.max(max, r.latencyMs ?? 0),
    0,
  );
  return {
    allPassed: failed.length === 0,
    passedCount: results.length - failed.length,
    totalCount: results.length,
    failed,
    maxLatencyMs,
  };
}

/**
 * Slack Incoming Webhook(Block Kit) 메시지 페이로드를 생성합니다.
 */
export function buildSlackAlertPayload({
  summary,
  results,
  trigger = "manual",
  commitSha = "",
  runUrl = "",
}) {
  const headerText = summary.allPassed
    ? "✅ [유스핀 타운] 프로덕션 헬스체크 정상"
    : "🚨 [유스핀 타운] 프로덕션 장애/지연 감지";

  const lines = results.map(
    (r) =>
      `${r.ok ? "🟢" : "🔴"} *${r.label}* — ${r.ok ? r.detail : r.detail} (${r.latencyMs}ms)`,
  );

  const metaParts = [`트리거: \`${trigger}\``];
  if (commitSha) metaParts.push(`커밋: \`${commitSha.slice(0, 7)}\``);
  metaParts.push(
    `결과: ${summary.passedCount}/${summary.totalCount} 통과 (최대 ${summary.maxLatencyMs}ms)`,
  );

  const blocks = [
    {
      type: "header",
      text: { type: "plain_text", text: headerText, emoji: true },
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `${metaParts.join(" · ")}\n\n${lines.join("\n")}`,
      },
    },
  ];

  if (runUrl) {
    blocks.push({
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `<${runUrl}|GitHub Actions 실행 로그 보기> · <https://metaverse.youthfinlab.com/|유스핀 타운 열기>`,
        },
      ],
    });
  }

  return {
    text: `${headerText} (${summary.passedCount}/${summary.totalCount})`,
    blocks,
  };
}

async function waitForTargetRelease(targetSha, maxWaitMs = 360_000) {
  if (!targetSha) return;
  const deadline = Date.now() + maxWaitMs;
  const releaseUrl = "https://metaverse.youthfinlab.com/yfl-release.txt";
  console.log(
    `[smoke] Waiting for metaverse release ${targetSha.slice(0, 7)} (up to ${Math.round(maxWaitMs / 1000)}s)...`,
  );

  while (Date.now() < deadline) {
    try {
      const res = await fetch(releaseUrl, { cache: "no-store" });
      if (res.ok) {
        const liveSha = (await res.text()).trim();
        if (liveSha === targetSha) {
          console.log(`[smoke] Release ${targetSha.slice(0, 7)} is now live!`);
          return;
        }
      }
    } catch {
      // retry until deadline
    }
    await new Promise((r) => setTimeout(r, 15_000));
  }
  console.log(
    `[smoke] Timed out waiting for ${targetSha.slice(0, 7)}; running checks against current live deployment.`,
  );
}

export async function runSmokeCheck() {
  const trigger = process.env.SMOKE_TRIGGER || "manual";
  const commitSha = process.env.TARGET_COMMIT_SHA || "";
  const runUrl = process.env.GITHUB_RUN_URL || "";
  const slackWebhookUrl = process.env.SLACK_WEBHOOK_URL || "";
  const notifyOnSuccess = process.env.NOTIFY_ON_SUCCESS === "true";

  if (trigger === "push" && commitSha) {
    await waitForTargetRelease(commitSha);
  }

  const results = await Promise.all(
    DEFAULT_SMOKE_TARGETS.map((target) => checkEndpoint(target)),
  );
  const summary = evaluateSmokeResults(results);

  for (const r of results) {
    console.log(
      `[${r.ok ? "PASS" : "FAIL"}] ${r.label} (${r.url}) -> HTTP ${r.status}, ${r.latencyMs}ms: ${r.detail}`,
    );
  }

  const shouldNotify = !summary.allPassed || notifyOnSuccess;
  if (shouldNotify && slackWebhookUrl) {
    const payload = buildSlackAlertPayload({
      summary,
      results,
      trigger,
      commitSha,
      runUrl,
    });
    const res = await fetch(slackWebhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.error(`[smoke] Failed to deliver Slack webhook: HTTP ${res.status}`);
    } else {
      console.log("[smoke] Slack notification delivered.");
    }
  } else if (shouldNotify && !slackWebhookUrl) {
    console.log(
      "[smoke] SLACK_WEBHOOK_URL is not configured; skipping Slack notification.",
    );
  }

  if (!summary.allPassed) {
    process.exitCode = 1;
  }
  return { summary, results };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await runSmokeCheck();
}
