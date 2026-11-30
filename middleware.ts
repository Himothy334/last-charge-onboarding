import { NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  if (process.env.LAST_CHARGE_ENABLE_BETA_BACKEND === 'true') return NextResponse.next();

  if (request.nextUrl.pathname === '/') {
    const demo = request.nextUrl.clone();
    demo.pathname = '/demo';
    demo.search = '';
    return NextResponse.redirect(demo, { headers: { 'Cache-Control': 'no-store' } });
  }

  return new NextResponse('Not available in this preview.', {
    status: 404,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export const config = { matcher: ['/', '/api/:path*', '/report/:path*'] };
