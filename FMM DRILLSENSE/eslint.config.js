import js from "@eslint/js";
import eslintPluginPrettier from "eslint-plugin-prettier/recommended";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", ".output", ".vinxi", "node_modules"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{js,jsx,ts,tsx}"],
    languageOptions: { ecmaVersion: 2022, sourceType: "module", parserOptions: { ecmaFeatures: { jsx: true } }, globals: { ...globals.browser, ...globals.node } },
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "no-undef": "off",
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": "off",
      "no-restricted-imports": ["error", { paths: [{ name: "server-only", message: "Use an explicit server module instead." }] }],
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }]
    }
  },
  // Deno edge functions parse untyped third-party JSON, so explicit any is accepted there.
  { files: ["supabase/functions/**/*.ts"], rules: { "@typescript-eslint/no-explicit-any": "off" } },
  eslintPluginPrettier,
  { rules: { "prettier/prettier": "off" } }
);
