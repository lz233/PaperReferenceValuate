import { NextRequest, NextResponse } from 'next/server';

export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ taskId: string }> }
) {
    try {
        const { taskId } = await params;

        const pollRes = await fetch(`https://mineru.net/api/v1/agent/parse/${taskId}`);
        const pollData = await pollRes.json();

        if (pollData.code !== 0) {
            return NextResponse.json(
                { state: 'failed', error: `Failed to poll MinerU task: ${pollData.msg}` },
                { status: 502 }
            );
        }

        const state = pollData.data.state;

        if (state === 'done') {
            const markdownUrl = pollData.data.markdown_url;
            const mdRes = await fetch(markdownUrl);
            const markdown = await mdRes.text();
            return NextResponse.json({ state: 'done', markdown });
        } else if (state === 'failed') {
            return NextResponse.json({
                state: 'failed',
                error: `MinerU parse task failed: ${pollData.data.err_msg}`,
            });
        }

        // Still processing
        return NextResponse.json({ state: 'processing' });
    } catch (error) {
        console.error('PDF poll error:', error);
        return NextResponse.json(
            { state: 'failed', error: `Poll failed: ${error instanceof Error ? error.message : String(error)}` },
            { status: 500 }
        );
    }
}
