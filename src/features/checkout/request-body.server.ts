export function boundedBody(request: Request, limit: number): Response | null {
  if (!request.body || Number(request.headers.get("content-length")) > limit) return null;
  let bytes = 0;
  const stream = request.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        bytes += chunk.byteLength;
        if (bytes > limit) controller.error(new Error("Request exceeds size limit"));
        else controller.enqueue(chunk);
      },
    }),
  );
  return new Response(stream);
}
