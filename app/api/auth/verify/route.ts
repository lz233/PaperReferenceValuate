import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
    const expectedCode = process.env.ACCESS_CODE;
    if (!expectedCode) {
        // No access code configured — always valid
        return NextResponse.json({ valid: true });
    }

    const { code } = await request.json();
    const valid = code === expectedCode;

    return NextResponse.json({ valid }, { status: valid ? 200 : 403 });
}
