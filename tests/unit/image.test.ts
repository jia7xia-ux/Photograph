import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import sharp from "sharp";
import { processImage } from "@/lib/image/process";

describe("processImage", () => {
  it("makes a WebP display version (max 2048px) and a 600px thumbnail", async () => {
    const big = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: "#c9977a" } }).jpeg().toBuffer();
    const r = await processImage(big);
    expect(r.width).toBe(2048);
    expect(r.height).toBe(1536);
    const d = await sharp(r.display).metadata();
    const t = await sharp(r.thumb).metadata();
    expect(d.format).toBe("webp");
    expect(t.format).toBe("webp");
    expect(t.width).toBe(600);
    expect(r.display.length).toBeLessThan(big.length);
  });

  it("rejects a file that is not an image", async () => {
    await expect(processImage(Buffer.from("not an image"))).rejects.toThrow();
  });

  it("rejects an unsupported format", async () => {
    const gif = await sharp({ create: { width: 10, height: 10, channels: 3, background: "#fff" } }).gif().toBuffer();
    await expect(processImage(gif)).rejects.toThrow("unsupported_image");
  });
});
