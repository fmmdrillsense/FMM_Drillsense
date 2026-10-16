import React from "react";
import ReactDOM from "react-dom/client";
import "@/lib/db";
import App from "@/App.jsx";
import "@/index.css";
import { supabaseConfigReady } from "@/integrations/supabase/client";

function MissingSupabaseConfig() {
  return <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6"><section className="w-full max-w-xl rounded-2xl border border-slate-700 bg-slate-900 p-8 shadow-2xl"><h1 className="text-2xl font-bold">Supabase configuration required</h1><p className="mt-3 text-slate-300">This deployment is missing the two public frontend environment variables, so DrillSense cannot connect to authentication or data.</p><div className="mt-6 rounded-lg bg-slate-950 p-4 font-mono text-sm text-cyan-300">VITE_SUPABASE_URL<br/>VITE_SUPABASE_PUBLISHABLE_KEY</div><ol className="mt-6 list-decimal space-y-2 pl-5 text-sm text-slate-300"><li>Open Vercel Project Settings, then Environment Variables.</li><li>Add both variables for Production, Preview, and Development.</li><li>Redeploy without using the previous build cache.</li></ol><p className="mt-6 text-xs text-slate-400">Use the Supabase project URL and publishable key only. Never put the service-role key in Vercel frontend variables.</p></section></main>;
}

ReactDOM.createRoot(document.getElementById("root")).render(supabaseConfigReady ? <App /> : <MissingSupabaseConfig />);
