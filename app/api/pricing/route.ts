import { NextResponse } from "next/server";
import { getPublicPricing } from "@/lib/data/public";
import { handleDbError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getPublicPricing());
  } catch (e) {
    return handleDbError(e as { message?: string });
  }
}
