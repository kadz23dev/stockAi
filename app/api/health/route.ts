import { NextResponse } from "next/server";
import { isFirebaseConfigured } from "@/lib/firebase/client";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "stockmind-ai",
      mode: isFirebaseConfigured() ? "firebase" : "demo",
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
