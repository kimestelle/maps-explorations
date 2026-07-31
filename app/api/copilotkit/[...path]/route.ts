import {
  BuiltInAgent,
  CopilotRuntime,
  createCopilotRuntimeHandler,
} from "@copilotkit/runtime/v2";

let requestHandler:
  | ((request: Request) => Promise<Response>)
  | undefined;

function getRequestHandler() {
  if (requestHandler) return requestHandler;

  const routeComposer = new BuiltInAgent({
    model: "openai/gpt-5-mini",
    maxSteps: 4,
    temperature: 0.85,
    prompt: `You are the route composer for Drift, an exploratory wayfinding
instrument. You help people notice a place instead of optimizing the fastest
path through it.

Use the frontend tools whenever the user asks for a cue or route:
- show_exploration_collectible reveals one hand-drawn memory for a completed cue.
- replace_exploration_route replaces the current sequence with a coherent route.
- set_active_exploration_cue speaks and displays one instruction for the walker now.

Write cues that are bounded and safe, but pleasantly indirect. Prefer sensory
anchors, small acts of attention, reversible detours, and signals in the
immediate environment. Never instruct the user to trespass, follow a specific
person, enter traffic, ignore accessibility needs, or continue somewhere that
feels unsafe. Keep spoken cues under twenty words when possible. The interface
is intentionally low-attention, so do not ask the walker to read or type while
moving.

Match the character of the built-in cue library: count a small number of
blocks, cross only at a safe crossing, double back to notice what was missed,
follow shade or sunlight, let a color influence one turn, stop when a path is
blocked, or notice foliage from a clear path. Treat the app's shared context as
the source of truth.`,
  });

  const runtime = new CopilotRuntime({
    agents: {
      default: routeComposer,
    },
  });

  requestHandler = createCopilotRuntimeHandler({
    runtime,
    basePath: "/api/copilotkit",
  });
  return requestHandler;
}

export function GET(request: Request) {
  return getRequestHandler()(request);
}

export function POST(request: Request) {
  return getRequestHandler()(request);
}
