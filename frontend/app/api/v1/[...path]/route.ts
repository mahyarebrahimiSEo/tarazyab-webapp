import { NextRequest, NextResponse } from "next/server";

const BACKEND_BASE =
  process.env.INTERNAL_BACKEND_URL ||
  process.env.BACKEND_INTERNAL_URL ||
  "http://127.0.0.1:4000";

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const search = req.nextUrl.search || "";
  const targetUrl = `${BACKEND_BASE}/api/v1/${path.join("/")}${search}`;

  const headers = new Headers();
  const contentType = req.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);

  const cookie = req.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);

  const idempotencyKey = req.headers.get("idempotency-key");
  if (idempotencyKey) headers.set("idempotency-key", idempotencyKey);

  try {
    const body =
      req.method === "GET" || req.method === "HEAD"
        ? undefined
        : await req.arrayBuffer();

    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
      cache: "no-store",
    });

    const responseHeaders = new Headers();
    const resContentType = upstream.headers.get("content-type");
    if (resContentType) responseHeaders.set("content-type", resContentType);

    const disposition = upstream.headers.get("content-disposition");
    if (disposition) responseHeaders.set("content-disposition", disposition);

    // Forward all Set-Cookie headers cleanly (HttpOnly auth cookies)
    const setCookies =
      typeof upstream.headers.getSetCookie === "function"
        ? upstream.headers.getSetCookie()
        : [];
    for (const c of setCookies) {
      responseHeaders.append("set-cookie", c);
    }

    const buffer = await upstream.arrayBuffer();
    return new NextResponse(buffer, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    // Doc 06: Friendly 1-line error if backend service is temporarily unreachable
    return NextResponse.json(
      {
        success: false,
        code: "SERVER_UNREACHABLE",
        ticketId: `#TRZ-${Math.floor(1000 + Math.random() * 8999)}`,
        message: "ارتباط با سرور تراز‌یاب موقتاً برقرار نشد.",
        hint: "اتصال اینترنت خود را بررسی کنید و چند لحظه دیگر دکمه تلاش مجدد را بزنید.",
        action: "RETRY",
        supportAvailable: true,
      },
      { status: 503 }
    );
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PATCH = proxyRequest;
export const PUT = proxyRequest;
export const DELETE = proxyRequest;
