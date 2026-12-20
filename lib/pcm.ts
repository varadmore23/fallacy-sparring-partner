// HTTP chunks can split a little-endian sample between its two bytes.
export async function* pcmFrames(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  let pending = new Uint8Array(0);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const data = new Uint8Array(pending.length + value.length);
      data.set(pending);
      data.set(value, pending.length);
      if (data.length < 4800) {
        pending = data;
        continue;
      }
      const end = data.length - (data.length % 2);
      yield data.slice(0, end);
      pending = data.slice(end);
    }
    if (pending.length % 2) throw Error("Truncated sample");
    if (pending.length) yield pending;
  } finally {
    reader.releaseLock();
  }
}
