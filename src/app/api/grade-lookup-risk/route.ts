import { NextRequest, NextResponse } from "next/server"
import { parseRiskCheckerQuery } from "@/lib/risk-checker"
import { queryRiskChecker } from "@/lib/risk-checker-query"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const query = parseRiskCheckerQuery({
    borough: params.get("borough"),
    neighborhood: params.get("neighborhood"),
    cuisine: params.get("cuisine"),
    hours: params.get("hours"),
    risk: params.get("risk"),
    page: params.get("page"),
    limit: params.get("limit"),
  })
  try {
    const payload = await queryRiskChecker(query)
    return NextResponse.json(payload, {
      headers: {
        "cache-control": "private, max-age=60",
      },
    })
  } catch {
    return NextResponse.json({ error: "The checker could not read published listings." }, { status: 500 })
  }
}

export async function POST() {
  return NextResponse.json({ error: "This endpoint is read only." }, { status: 405 })
}
