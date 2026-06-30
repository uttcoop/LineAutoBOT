import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { formatBillReply, processBillImage } from "../src/bill/processor.js";
import { handleBillImageEvent } from "../src/line/webhook-handler.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, "..", "tests", "fixtures");

type Scenario = {
  name: string;
  file: string;
};

const scenarios: Scenario[] = [
  { name: "ส่งรูปบิล JPG", file: "sample-bill.jpg" },
  { name: "ส่งรูปบิล PNG", file: "sample-bill.png" },
];

async function simulateLineImageUpload(file: string) {
  const buffer = readFileSync(join(fixturesDir, file));
  const processResult = processBillImage(buffer);
  const formatted = formatBillReply(processResult);

  const reply = await handleBillImageEvent(
    {
      type: "message",
      replyToken: "demo-reply-token",
      message: {
        id: `demo-${file}`,
        type: "image",
      },
    } as never,
    {
      lineClient: {
        getMessageContent: async () => buffer,
        replyMessage: async (_token, text) => {
          console.log("LINE OA reply:\n", text);
        },
      },
      processBillImage,
      formatBillReply,
    },
  );

  return { processResult, reply };
}

console.log("=== ทดสอบผลส่งรูปบิล (JPG/PNG) ไปที่ LINE OA ===\n");

for (const scenario of scenarios) {
  console.log(`--- ${scenario.name} (${scenario.file}) ---`);
  const { processResult, reply } = await simulateLineImageUpload(scenario.file);
  console.log("ผลตรวจสอบไฟล์:", processResult);
  console.log("ข้อความตอบกลับใน LINE:", reply);
  console.log();
}

console.log("--- ทดสอบไฟล์ไม่รองรับ (GIF) ---");
const badResult = processBillImage(Buffer.from("GIF89a"));
console.log(formatBillReply(badResult));
