import { NextRequest, NextResponse } from "next/server";
import { authenticateLearningRequest } from "@/lib/learning-auth";
import { getLearningDashboard } from "@/lib/learning-data";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const auth = await authenticateLearningRequest(request);
  if (!auth.user) {
    return NextResponse.json(
      { error: auth.message },
      { status: auth.status, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const data = await getLearningDashboard(prisma, auth.user.email);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" }
    });
  } catch {
    console.error("[Learning API] Unable to load learning data");
    return NextResponse.json(
      { error: "Impossible de charger ton parcours pour le moment." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
