import { NextRequest, NextResponse } from 'next/server';

const ACCESS_CODE_HEADER = 'x-access-code';

export function middleware(request: NextRequest) {
    // Only protect /api/* routes, except /api/auth/verify
    if (!request.nextUrl.pathname.startsWith('/api/') || request.nextUrl.pathname === '/api/auth/verify') {
        return NextResponse.next();
    }

    const expectedCode = process.env.ACCESS_CODE;
    if (!expectedCode) {
        // No access code configured on server — skip validation
        return NextResponse.next();
    }

    const providedCode = request.headers.get(ACCESS_CODE_HEADER);
    if (providedCode !== expectedCode) {
        return NextResponse.json(
            { error: 'Forbidden: invalid access code' },
            { status: 403 }
        );
    }

    return NextResponse.next();
}

export const config = {
    matcher: '/api/:path*',
};
