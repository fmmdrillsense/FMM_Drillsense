import { describe, expect, it } from "vitest";
import { authEventAction } from "./authEvents";

describe("authEventAction", () => {
  it("ignores token refreshes and tab-focus SIGNED_IN for the same user", () => {
    expect(authEventAction("TOKEN_REFRESHED", "u1", "u1")).toBe("ignore");
    expect(authEventAction("SIGNED_IN", "u1", "u1")).toBe("ignore");
    expect(authEventAction("INITIAL_SESSION", "u1", "u1")).toBe("ignore");
  });
  it("loads the user on a real sign-in or account switch", () => {
    expect(authEventAction("SIGNED_IN", null, "u1")).toBe("load_user");
    expect(authEventAction("SIGNED_IN", "u1", "u2")).toBe("load_user");
  });
  it("reloads the profile when the user record changes", () => {
    expect(authEventAction("USER_UPDATED", "u1", "u1")).toBe("load_user");
  });
  it("signs out only when someone was signed in", () => {
    expect(authEventAction("SIGNED_OUT", "u1", null)).toBe("signed_out");
    expect(authEventAction("SIGNED_OUT", null, null)).toBe("ignore");
    expect(authEventAction("INITIAL_SESSION", null, null)).toBe("ignore");
  });
});
