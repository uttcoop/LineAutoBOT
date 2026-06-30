import type { WebhookEvent, MessageEvent, ImageEventMessage } from "@line/bot-sdk";

export type LineReplyClient = {
  replyMessage(replyToken: string, text: string): Promise<void>;
  getMessageContent(messageId: string): Promise<Buffer>;
};

export type BillImageHandlerDeps = {
  lineClient: LineReplyClient;
  processBillImage: (buffer: Buffer) => import("../bill/processor.js").BillProcessOutcome;
  formatBillReply: (result: import("../bill/processor.js").BillProcessOutcome) => string;
};

function isImageMessageEvent(
  event: WebhookEvent,
): event is MessageEvent & { message: ImageEventMessage } {
  return event.type === "message" && event.message.type === "image";
}

export async function handleBillImageEvent(
  event: WebhookEvent,
  deps: BillImageHandlerDeps,
): Promise<string | null> {
  if (!isImageMessageEvent(event)) {
    return null;
  }

  const { replyToken, message } = event;
  const imageBuffer = await deps.lineClient.getMessageContent(message.id);
  const result = deps.processBillImage(imageBuffer);
  const replyText = deps.formatBillReply(result);

  await deps.lineClient.replyMessage(replyToken, replyText);
  return replyText;
}

export async function handleWebhookEvents(
  events: WebhookEvent[],
  deps: BillImageHandlerDeps,
): Promise<Array<{ eventType: string; reply: string | null }>> {
  const results: Array<{ eventType: string; reply: string | null }> = [];

  for (const event of events) {
    if (event.type !== "message") {
      results.push({ eventType: event.type, reply: null });
      continue;
    }

    const reply = await handleBillImageEvent(event, deps);
    results.push({ eventType: event.type, reply });
  }

  return results;
}
