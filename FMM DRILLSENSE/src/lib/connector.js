import { invokeFunction } from "@/lib/functionsClient";

const request = (connection) => ({
  sourceId: connection.sourceId,
  endpoint: connection.endpoint || connection.url,
  apiKey: connection.apiKey,
  username: connection.username,
  authType: connection.authType,
});

/** One live reading through the server-side connector (browsers cannot call industrial servers directly). */
export async function fetchConnectorSnapshot(connection) {
  const data = await invokeFunction("connector", request(connection));
  if (!data?.ok) throw new Error(data?.message || "The data source returned no readable measurements.");
  return data;
}

/** Connection test for any non-OpenLab source. Runs the same server-side request as live polling, so a pass here means Connect will work. */
export async function testConnector(connection) {
  const data = await invokeFunction("connector", request(connection));
  if (!data?.ok) return { ok: false, message: data?.message || "The data source returned no readable measurements." };
  const list = Array.isArray(data.fields) ? data.fields : [];
  return { ok: true, simRunning: true, message: `Connected. Recognised ${list.length} measurement${list.length === 1 ? "" : "s"}: ${list.join(", ")}.` };
}
