import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/session';

export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? verifySessionToken(token) : null;
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/parent')) {
    if (!session || session.role !== 'PARENT') {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  if (pathname.startsWith('/child')) {
    if (!session || session.role !== 'CHILD') {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  if (pathname === '/overview' || pathname.startsWith('/overview/')) {
    if (!session) {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  if (pathname === '/minigame' || pathname.startsWith('/minigame/')) {
    if (!session) {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  if (pathname === '/family' || pathname.startsWith('/family/')) {
    if (!session) {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/parent/:path*',
    '/child/:path*',
    '/overview',
    '/overview/:path*',
    '/minigame',
    '/minigame/:path*',
    '/family',
    '/family/:path*',
  ],
};
