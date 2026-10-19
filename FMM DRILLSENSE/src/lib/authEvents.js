// Decides how the app reacts to Supabase auth events.
//
// supabase-js re-emits SIGNED_IN when a tab regains focus and TOKEN_REFRESHED
// roughly every hour. Treating those as a fresh sign-in used to flip the app back
// into its loading state, which unmounted every page and looked like the site
// refreshing itself. Only a real change of identity should touch the UI.
//
// Returns one of:
//   "signed_out"  clear the session
//   "load_user"   a different user (or a changed profile) needs to be loaded
//   "ignore"      same user, nothing to do
export function authEventAction(event, currentUserId, sessionUserId) {
  if (event === "SIGNED_OUT" || !sessionUserId) return currentUserId ? "signed_out" : "ignore";
  if (event === "USER_UPDATED") return "load_user";
  if (sessionUserId !== currentUserId) return "load_user";
  return "ignore";
}
