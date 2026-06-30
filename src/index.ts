import express from "express";
import { middleware, Client, WebhookEvent } from "@line/bot-sdk";
import { formatBillReply, processBillImage } from "./bill/processor.js";
import { handleWebhookEvents } from "./line/webhook-handler.js";

const channelSecret = process.env.LINE_CHANNEL_SECRET;
const channelAccessToken = process.env.LINE_CHANNEL_ACCESS_TOKEN;
const port = Number(process.env.PORT ?? 3000);

if (!channelSecret || !channelAccessToken) {
  console.warn(
    "LINE_CHANNEL_SECRET และ LINE_CHANNEL_ACCESS_TOKEN ยังไม่ได้ตั้งค่า — webhook จะไม่สามารถยืนยัน signature ได้จนกว่าจะตั้ง env",
  );
}

const lineClient = new Client({
  channelAccessToken: channelAccessToken ?? "placeholder",
});

const app = express();

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "LineAutoBOT" });
});

if (channelSecret) {
  app.post(
    "/webhook",
    middleware({ channelSecret }),
    async (req, res) => {
      const events = req.body.events as WebhookEvent[];
      const results = await handleWebhookEvents(events, {
        lineClient: {
          replyMessage: async (replyToken, text) => {
            await lineClient.replyMessage(replyToken, { type: "text", text });
          },
          getMessageContent: async (messageId) => {
            const stream = await lineClient.getMessageContent(messageId);
            const chunks: Buffer[] = [];
            for await (const chunk of stream) {
              chunks.push(Buffer.from(chunk));
            }
            return Buffer.concat(chunks);
          },
        },
        processBillImage,
        formatBillReply,
      });

      console.log("Webhook results:", JSON.stringify(results, null, 2));
      res.status(200).json({ results });
    },
  );
} else {
  app.post("/webhook", (_req, res) => {
    res.status(503).json({
      error: "LINE_CHANNEL_SECRET is not configured",
    });
  });
}

if (process.env.NODE_ENV !== "test") {
  app.listen(port, () => {
    console.log(`LineAutoBOT listening on port ${port}`);
  });
}

export { app, handleWebhookEvents, lineClient };
