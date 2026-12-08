import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "stockmind-ai",
      mode: "demo",
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
