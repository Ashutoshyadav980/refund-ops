import { NextRequest } from 'next/server';
import { SupportAgentGraph } from '@/agents/stateGraph';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { message, history } = await req.json();

    if (!message) {
      return new Response(JSON.stringify({ error: 'Message is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        // SSE formatting helper
        const sendSSE = (type: 'log' | 'token' | 'end', data: unknown) => {
          const sseString = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
          controller.enqueue(encoder.encode(sseString));
        };

        const agent = new SupportAgentGraph(message, history || [], (event) => {
          sendSSE(event.type, event.data);
        });

        try {
          await agent.run();
        } catch (err: unknown) {
          console.error('Error running agent graph:', err);
          const errorLog = {
            id: 'err-' + Math.random().toString(36).substring(2, 9),
            step: 'response_generation' as const,
            status: 'failed' as const,
            message: err instanceof Error ? err.message : 'An error occurred during agent graph processing.',
            timestamp: new Date().toISOString(),
          };
          sendSSE('log', { log: errorLog, state: {} });
          sendSSE('token', { token: '\n\nI apologize, but I encountered an internal error while processing your request. Please try again or contact manual support.' });
          sendSSE('end', {});
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no', // Bypass proxy buffers for smooth real-time SSE delivery
      },
    });
  } catch (error: unknown) {
    console.error('Error in API Chat Route:', error);
    const errMsg = error instanceof Error ? error.message : 'Internal Server Error';
    return new Response(JSON.stringify({ error: errMsg }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
