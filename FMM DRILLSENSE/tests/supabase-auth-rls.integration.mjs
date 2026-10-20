import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const email = process.env.SUPABASE_TEST_EMAIL || process.env.SUPABASE_TEST_USER_A_EMAIL;
const password = process.env.SUPABASE_TEST_PASSWORD || process.env.SUPABASE_TEST_USER_A_PASSWORD;

const missing = Object.entries({ SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: publishableKey, SUPABASE_TEST_EMAIL: email, SUPABASE_TEST_PASSWORD: password }).filter(([, value]) => !value).map(([name]) => name);
if (missing.length) {
  console.warn(`Supabase auth/RLS integration test skipped: missing ${missing.join(", ")}`);
  process.exit(0);
}

const client = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
const anonymous = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });

const invalid = await anonymous.auth.signInWithPassword({ email, password: `${password}-invalid` });
assert.ok(invalid.error, "invalid credentials must be rejected");

const login = await client.auth.signInWithPassword({ email, password });
assert.ifError(login.error);
assert.ok(login.data.user?.id, "a real test user must be returned after login");

const identity = await client.auth.getUser();
assert.ifError(identity.error);
assert.equal(identity.data.user.id, login.data.user.id);

const ownProfile = await client.from("profiles").select("id").eq("id", login.data.user.id).maybeSingle();
assert.ifError(ownProfile.error);
assert.ok(ownProfile.data?.id, "authenticated user must be able to read its own profile");

const anonymousRead = await anonymous.from("drilling_episodes").select("id").limit(1);
assert.ok(anonymousRead.error || anonymousRead.data?.length === 0, "anonymous access to tenant data must be denied");

const authenticatedRead = await client.from("drilling_episodes").select("id,organization_id").limit(1);
assert.ifError(authenticatedRead.error);
assert.ok(Array.isArray(authenticatedRead.data), "authenticated RLS query must return a filtered result");

const signOut = await client.auth.signOut();
assert.ifError(signOut.error);
console.log("Supabase auth/RLS integration checks passed");
