import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Vendored as-is from the Animate UI registry into components/hallmark/animate-ui/ (the Hallmark
  // kit's primitives; see components.manifest.json in the GE ticker reference). Rewritten behaviour
  // is a port bug, so the React Compiler's rewrite-oriented rules are off for that folder only.
  {
    files: ["components/hallmark/animate-ui/**"],
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/immutability": "off",
      "react-hooks/preserve-manual-memoization": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "e2e-tests/**",
  ]),
]);

export default eslintConfig;
