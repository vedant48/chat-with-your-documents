import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const MAX_BATCH_SIZE = 32;
const session = new Supabase.ai.Session("gte-small");

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  let body: { input?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { input } = body;
  if (!Array.isArray(input) || input.length === 0) {
    return Response.json(
      { error: "input must be a non-empty array of strings" },
      { status: 400 },
    );
  }

  if (input.length > MAX_BATCH_SIZE) {
    return Response.json(
      { error: `Batch size exceeds maximum of ${MAX_BATCH_SIZE}` },
      { status: 400 },
    );
  }

  if (input.some((item) => typeof item !== "string" || item.trim().length === 0)) {
    return Response.json(
      { error: "All items in input must be non-empty strings" },
      { status: 400 },
    );
  }

  const embeddings = await Promise.all(
    input.map(
      (text) =>
        session.run(text, { mean_pool: true, normalize: true }) as Promise<number[]>,
    ),
  );

  return Response.json({ embeddings });
});
