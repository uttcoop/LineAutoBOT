import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { formatBillReply, processBillImage } from "../src/bill/processor.js";
import { handleBillImageEvent } from "../src/line/webhook-handler.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(__dirname, "fixtures");

function loadFixture(name: string): Buffer {
  return readFileSync(join(fixturesDir, name));
}

describe("processBillImage", () => {
  it("accepts JPEG bill images", () => {
    const buffer = loadFixture("sample-bill.jpg");
    const result = processBillImage(buffer);

    expect(result).toEqual({
      ok: true,
      format: "jpeg",
      mimeType: "image/jpeg",
      sizeBytes: buffer.length,
      summary: expect.stringContaining("รับรูปบิลสำเร็จ"),
    });
  });

  it("accepts PNG bill images", () => {
    const buffer = loadFixture("sample-bill.png");
    const result = processBillImage(buffer);

    expect(result).toEqual({
      ok: true,
      format: "png",
      mimeType: "image/png",
      sizeBytes: buffer.length,
      summary: expect.stringContaining("รับรูปบิลสำเร็จ"),
    });
  });

  it("rejects unsupported formats", () => {
    const result = processBillImage(Buffer.from("not-an-image"));

    expect(result).toEqual({
      ok: false,
      code: "UNSUPPORTED_FORMAT",
      message: "รองรับเฉพาะไฟล์ JPG และ PNG เท่านั้น",
    });
  });

  it("rejects empty files", () => {
    const result = processBillImage(Buffer.alloc(0));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("EMPTY_FILE");
    }
  });
});

describe("handleBillImageEvent", () => {
  it("downloads image from LINE and replies with bill result", async () => {
    const jpeg = loadFixture("sample-bill.jpg");
    const replyMessage = vi.fn().mockResolvedValue(undefined);
    const getMessageContent = vi.fn().mockResolvedValue(jpeg);

    const reply = await handleBillImageEvent(
      {
        type: "message",
        replyToken: "reply-token",
        message: {
          id: "msg-123",
          type: "image",
        },
      } as never,
      {
        lineClient: { replyMessage, getMessageContent },
        processBillImage,
        formatBillReply,
      },
    );

    expect(getMessageContent).toHaveBeenCalledWith("msg-123");
    expect(replyMessage).toHaveBeenCalledOnce();
    expect(reply).toContain("✅ รับรูปบิลสำเร็จ");
    expect(reply).toContain("JPEG");
  });

  it("replies with error when PNG/JPG validation fails", async () => {
    const replyMessage = vi.fn().mockResolvedValue(undefined);
    const getMessageContent = vi.fn().mockResolvedValue(Buffer.from("bad-data"));

    const reply = await handleBillImageEvent(
      {
        type: "message",
        replyToken: "reply-token",
        message: {
          id: "msg-456",
          type: "image",
        },
      } as never,
      {
        lineClient: { replyMessage, getMessageContent },
        processBillImage,
        formatBillReply,
      },
    );

    expect(reply).toContain("❌ ส่งรูปบิลไม่สำเร็จ");
    expect(reply).toContain("JPG และ PNG");
  });
});
