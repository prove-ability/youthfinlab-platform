import { parseVisit, visitLabel } from "@/lib/attribution";
import { publicPaths } from "@/lib/public-paths";
import { NextResponse } from "next/server";
import { addToNotionDatabase } from "@/lib/notion";

export async function POST(request: Request) {
  try {
    const data = await request.json();

    const visit = parseVisit(data.visit, publicPaths);
    const label = visit ? visitLabel(visit) : undefined;
    const notionResponse = await addToNotionDatabase(data, label);

    if (!notionResponse || !notionResponse.id) {
      throw new Error("Failed to add data to Notion");
    }

    try {
      const slackMessage = {
        blocks: [
          {
            type: "header",
            text: {
              type: "plain_text",
              text: "🎓 새로운 교육 문의가 접수되었습니다",
              emoji: true,
            },
          },
          ...(label
            ? [
                {
                  type: "section",
                  text: {
                    type: "plain_text",
                    text: "홈페이지 유입 · " + label,
                  },
                },
              ]
            : []),
          {
            type: "section",
            fields: [
              {
                type: "mrkdwn",
                text: `*이름:*\n${data.name}`,
              },
              {
                type: "mrkdwn",
                text: `*기관명:*\n${data.organization}`,
              },
            ],
          },
          {
            type: "section",
            fields: [
              {
                type: "mrkdwn",
                text: `*연락처:*\n${data.phoneNumber}`,
              },
              {
                type: "mrkdwn",
                text: `*교육 예산:*\n${data.budget}`,
              },
            ],
          },
          {
            type: "section",
            fields: [
              {
                type: "mrkdwn",
                text: `*교육 대상:*\n${data.target}`,
              },
            ],
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*상세 내용:*\n${data.details}`,
            },
          },
          {
            type: "section",
            text: {
              type: "mrkdwn",
              text: `*<https://notion.so/${process.env.NOTION_DATABASE_ID}|👉 노션에서 보기>*`,
            },
          },
        ],
      };

      const webhookUrl = process.env.SLACK_WEBHOOK_URL;

      if (!webhookUrl) {
        throw new Error("Slack Webhook URL is not configured");
      }

      const slackResponse = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(slackMessage),
        signal: AbortSignal.timeout(5000),
      });

      if (!slackResponse.ok) {
        throw new Error("Failed to send message to Slack");
      }
    } catch {
      console.error("INQUIRY_SAVED_SLACK_FAILED");
    }
    return NextResponse.json({ success: true });
  } catch {
    console.error("INQUIRY_SAVE_FAILED");
    return NextResponse.json(
      {
        error: "문의 저장 실패",
      },
      { status: 500 }
    );
  }
}
