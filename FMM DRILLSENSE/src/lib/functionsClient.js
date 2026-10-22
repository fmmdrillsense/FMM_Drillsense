import { supabase } from "@/integrations/supabase/client";

/** Turns a Supabase function transport error into a message a person can act on. */
async function readableError(error) {
  // The server answers with { message } on failures; supabase-js hides it behind a generic status text unless we read the body.
  try {
    const payload = await error?.context?.json?.();
    const message = payload?.message || payload?.error;
    if (message) return String(message);
  } catch {
    /* body was not JSON */
  }
  const name = error?.name || "";
  if (name === "FunctionsFetchError") return "Could not reach the DrillSense server. Check your internet connection and try again.";
  if (name === "FunctionsRelayError") return "The DrillSense data service is temporarily unavailable. Try again in a moment.";
  return "The data service returned an error. Try again, and contact support if it continues.";
}

/** Calls an edge function and throws an Error carrying the server's own explanation. */
export async function invokeFunction(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) throw new Error(await readableError(error));
  return data;
}
