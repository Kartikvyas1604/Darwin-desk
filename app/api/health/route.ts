import { NextResponse } from "next/server";
import { storeHealth } from "@/lib/server/store";

export async function GET() {
  return NextResponse.json(storeHealth());
}
