import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

const TEACHER_ROLES = new Set(["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"]);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isStudentProtected = pathname.startsWith("/student");
  const isTeacherProtected = pathname.startsWith("/teacher");

  if (!isStudentProtected && !isTeacherProtected) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (isStudentProtected) {
    if (!session || session.role !== "STUDENT") {
      const loginUrl = new URL("/login/student", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  if (isTeacherProtected) {
    if (!session || !TEACHER_ROLES.has(session.role)) {
      const loginUrl = new URL("/login/teacher", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/student/:path*", "/teacher/:path*"],
};
