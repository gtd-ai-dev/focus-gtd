import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "Foco",
    timestamp: new Date().toISOString(),
  });
}
