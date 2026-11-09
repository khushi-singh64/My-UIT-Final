const streams = new Map();

export function publishCommunityEvent(communityId, event) {
  for (const client of streams.get(String(communityId)) || []) {
    client.response.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
  }
}

export function addCommunityStream(communityId, response, userId) {
  const key = String(communityId);
  const client = { response, userId: String(userId) };
  if (!streams.has(key)) streams.set(key, new Set());
  streams.get(key).add(client);
  const heartbeat = setInterval(() => response.write(": keep-alive\n\n"), 25000);
  response.on("close", () => {
    clearInterval(heartbeat);
    streams.get(key)?.delete(client);
    if (!streams.get(key)?.size) streams.delete(key);
  });
}

export function revokeCommunityStreams(communityId, userId) {
  const key = String(communityId);
  for (const client of streams.get(key) || []) {
    if (client.userId === String(userId)) {
      client.response.write(`event: revoked\ndata: ${JSON.stringify({ type: "revoked" })}\n\n`);
      client.response.end();
      streams.get(key).delete(client);
    }
  }
}

export function closeCommunityStreams(communityId) {
  const key = String(communityId);
  for (const client of streams.get(key) || []) {
    client.response.write(`event: deleted\ndata: ${JSON.stringify({ type: "deleted" })}\n\n`);
    client.response.end();
  }
  streams.delete(key);
}
