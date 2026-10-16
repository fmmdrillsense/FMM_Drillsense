import { supabase } from "@/integrations/supabase/client";

export async function fetchConnectorSnapshot(connection) {
  const { data, error } = await supabase.functions.invoke("connector", { body: { sourceId: connection.sourceId, endpoint: connection.endpoint || connection.url, apiKey: connection.apiKey, username: connection.username } });
  if (error) throw error;
  if (!data?.ok) throw new Error(data?.message || "Connector returned no data");
  return data;
}
