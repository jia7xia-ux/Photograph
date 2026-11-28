import { NextResponse } from "next/server";
import { getCategories, getGallery } from "@/lib/data/public";
import { handleDbError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [photos, categories] = await Promise.all([getGallery(), getCategories()]);
    return NextResponse.json({ photos, categories });
  } catch (e) {
    return handleDbError(e as { message?: string });
  }
}
