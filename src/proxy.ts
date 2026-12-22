import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["fa", "en"];

/** Adds the locale prefix (/fa or /en) to every page URL. */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const first = pathname.split("/")[1];
  if (LOCALES.includes(first)) return NextResponse.next();
  const saved = request.cookies.get("cg_locale")?.value;
  const accept = request.headers.get("accept-language") ?? "";
  const locale = saved && LOCALES.includes(saved) ? saved : /^en\b/i.test(accept) ? "en" : "fa";
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  url.search = search;
  return NextResponse.redirect(url);
}

export const config = {
  // skip API, uploads, Next internals and files with an extension
  matcher: ["/((?!api|uploads|_next|.*\\..*).*)"],
};
