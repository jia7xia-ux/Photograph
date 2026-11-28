import { describe, expect, it } from "vitest";
import { photoSrcSet } from "@/lib/photos";

const urls = { thumbUrl: "t.webp", displayUrl: "d.webp" };

describe("photoSrcSet", () => {
  it("lists the grid and full versions with their real widths", () => {
    expect(photoSrcSet({ ...urls, width: 2560, height: 1707 })).toBe("t.webp 1200w, d.webp 2560w");
    expect(photoSrcSet({ ...urls, width: 1707, height: 2560 })).toBe("t.webp 800w, d.webp 1707w");
  });
  it("uses only the full version when the photo is already small", () => {
    expect(photoSrcSet({ ...urls, width: 1000, height: 800 })).toBe("d.webp 1000w");
  });
  it("gives no srcset when the size is unknown", () => {
    expect(photoSrcSet({ ...urls, width: null, height: null })).toBeUndefined();
  });
});
