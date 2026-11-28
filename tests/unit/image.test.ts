import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import sharp from "sharp";
import { processImage } from "@/lib/image/process";

describe("processImage", () => {
  it("makes a WebP display version (max 2560px) and a 1200px thumbnail", async () => {
    const big = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: "#c9977a" } }).jpeg().toBuffer();
    const r = await processImage(big);
    expect(r.width).toBe(2560);
    expect(r.height).toBe(1920);
    const d = await sharp(r.display).metadata();
    const t = await sharp(r.thumb).metadata();
    expect(d.format).toBe("webp");
    expect(t.format).toBe("webp");
    expect(t.width).toBe(1200);
    expect(t.height).toBe(900);
    expect(r.display.length).toBeLessThan(big.length);
  });

  it("fits portrait photos by their long side", async () => {
    const tall = await sharp({ create: { width: 3000, height: 4500, channels: 3, background: "#e8c9b5" } }).jpeg().toBuffer();
    const r = await processImage(tall);
    expect([r.width, r.height]).toEqual([1707, 2560]);
    const t = await sharp(r.thumb).metadata();
    expect([t.width, t.height]).toEqual([800, 1200]);
  });

  it("does not enlarge small photos", async () => {
    const small = await sharp({ create: { width: 800, height: 600, channels: 3, background: "#fff" } }).jpeg().toBuffer();
    const r = await processImage(small);
    expect([r.width, r.height]).toEqual([800, 600]);
  });

  it("rejects a file that is not an image", async () => {
    await expect(processImage(Buffer.from("not an image"))).rejects.toThrow();
  });

  it("rejects an unsupported format", async () => {
    const gif = await sharp({ create: { width: 10, height: 10, channels: 3, background: "#fff" } }).gif().toBuffer();
    await expect(processImage(gif)).rejects.toThrow("unsupported_image");
  });
});
