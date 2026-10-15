// Stub for legacy app params. Returns nulls since we use Supabase auth directly.
const isNode = typeof window === "undefined";
export const appParams = {
  appId: null,
  token: null,
  fromUrl: isNode ? null : window.location.href,
  functionsVersion: null,
  appBaseUrl: null,
};
