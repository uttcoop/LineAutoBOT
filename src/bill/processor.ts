export type BillFormat = "jpeg" | "png";

export type BillProcessResult = {
  ok: true;
  format: BillFormat;
  mimeType: string;
  sizeBytes: number;
  summary: string;
};

export type BillProcessError = {
  ok: false;
  code: "UNSUPPORTED_FORMAT" | "EMPTY_FILE" | "FILE_TOO_LARGE";
  message: string;
};

export type BillProcessOutcome = BillProcessResult | BillProcessError;

const MAX_BILL_SIZE_BYTES = 10 * 1024 * 1024;

const JPEG_MAGIC = [0xff, 0xd8, 0xff] as const;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

function startsWithMagicBytes(buffer: Buffer, magic: readonly number[]): boolean {
  if (buffer.length < magic.length) {
    return false;
  }

  return magic.every((byte, index) => buffer[index] === byte);
}

function detectFormat(buffer: Buffer): BillFormat | null {
  if (startsWithMagicBytes(buffer, JPEG_MAGIC)) {
    return "jpeg";
  }

  if (startsWithMagicBytes(buffer, PNG_MAGIC)) {
    return "png";
  }

  return null;
}

export function processBillImage(buffer: Buffer): BillProcessOutcome {
  if (buffer.length === 0) {
    return {
      ok: false,
      code: "EMPTY_FILE",
      message: "ไฟล์รูปบิลว่างเปล่า กรุณาส่งรูปใหม่อีกครั้ง",
    };
  }

  if (buffer.length > MAX_BILL_SIZE_BYTES) {
    return {
      ok: false,
      code: "FILE_TOO_LARGE",
      message: `ไฟล์ใหญ่เกินไป (${formatBytes(buffer.length)}) สูงสุด ${formatBytes(MAX_BILL_SIZE_BYTES)}`,
    };
  }

  const format = detectFormat(buffer);
  if (!format) {
    return {
      ok: false,
      code: "UNSUPPORTED_FORMAT",
      message: "รองรับเฉพาะไฟล์ JPG และ PNG เท่านั้น",
    };
  }

  const mimeType = format === "jpeg" ? "image/jpeg" : "image/png";

  return {
    ok: true,
    format,
    mimeType,
    sizeBytes: buffer.length,
    summary: `รับรูปบิลสำเร็จ (${format.toUpperCase()}, ${formatBytes(buffer.length)})`,
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatBillReply(result: BillProcessOutcome): string {
  if (!result.ok) {
    return `❌ ส่งรูปบิลไม่สำเร็จ\n${result.message}`;
  }

  return [
    "✅ รับรูปบิลสำเร็จ",
    `• ประเภทไฟล์: ${result.format.toUpperCase()}`,
    `• MIME: ${result.mimeType}`,
    `• ขนาด: ${formatBytes(result.sizeBytes)}`,
    "",
    "ระบบได้รับรูปบิลแล้ว และพร้อมส่งต่อเพื่อประมวลผลต่อไป",
  ].join("\n");
}
