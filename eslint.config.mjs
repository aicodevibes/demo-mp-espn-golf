import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const internalEspnHelpersPatterns = [
  "**/espn/eventHelpers",
  "**/espn/eventHelpers.*",
  "@/lib/espn/eventHelpers",
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // ADR-0002: Prevent importing internal espn/eventHelpers outside src/lib/espn/**
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/espn/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: internalEspnHelpersPatterns,
              message: "ADR-0002: Import from '@/lib/espn' (EspnTournamentAdapter) instead of internal eventHelpers.",
            },
          ],
        },
      ],
    },
  },
  // AGENTS.md: Prevent importing firebase-admin in client modules (while leaving SSR page.tsx/layout.tsx unrestricted)
  {
    files: [
      "src/components/**/*.{ts,tsx}",
      "src/context/**/*.{ts,tsx}",
      "src/hooks/**/*.{ts,tsx}",
      "src/lib/firebase/**/*.{ts,tsx}",
      "src/app/**/*Client.tsx",
      "src/app/**/error.tsx",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "firebase-admin",
              message: "AGENTS.md: Never import firebase-admin in client modules.",
            },
          ],
          patterns: [
            {
              group: ["firebase-admin/*", ...internalEspnHelpersPatterns],
              message: "Boundary violation: do not import firebase-admin or internal espn/eventHelpers in client modules.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
