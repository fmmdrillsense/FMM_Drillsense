import React from "react";
import ReactDOM from "react-dom/client";
// CRITICAL: install the local SDK shim BEFORE any other module evaluates
// `globalThis.__B44_DB__` (every page/component captures it at import time).
import "@/api/base44Client";
import App from "@/App.jsx";
import "@/index.css";

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
