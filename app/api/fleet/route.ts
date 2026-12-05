import { NextResponse } from "next/server";
import { getFleetDTO, hydrate } from "@/lib/server/store";

export async function GET() {
  await hydrate();
  return NextResponse.json(getFleetDTO(), {
    headers: { "cache-control": "no-store" },
  });
}
