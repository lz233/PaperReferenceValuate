import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
    try {
        const formData = await request.formData();
        const file = formData.get('file') as Blob | null;

        if (!file) {
            return NextResponse.json(
                { error: 'Missing required field: file' },
                { status: 400 }
            );
        }

        // Step 1: Create MinerU parse task
        const createRes = await fetch('https://mineru.net/api/v1/agent/parse/file', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ file_name: 'document.pdf', language: 'en' }),
        });
        const createData = await createRes.json();

        if (createData.code !== 0) {
            return NextResponse.json(
                { error: `Failed to create MinerU parse task: ${createData.msg}` },
                { status: 502 }
            );
        }

        const { task_id, file_url } = createData.data;

        // Step 2: Upload PDF to MinerU OSS
        const pdfBuffer = await file.arrayBuffer();
        const uploadRes = await fetch(file_url, {
            method: 'PUT',
            body: pdfBuffer,
        });

        if (!uploadRes.ok) {
            return NextResponse.json(
                { error: `Failed to upload file to MinerU OSS: ${uploadRes.statusText}` },
                { status: 502 }
            );
        }

        return NextResponse.json({ taskId: task_id });
    } catch (error) {
        console.error('PDF parse error:', error);
        return NextResponse.json(
            { error: `PDF parse failed: ${error instanceof Error ? error.message : String(error)}` },
            { status: 500 }
        );
    }
}
