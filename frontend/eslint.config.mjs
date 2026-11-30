import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Team convention: lines up to 80 columns. Long Tailwind classes are
      // split into several cn() arguments (imports and URLs excluded).
      "max-len": [
        "warn",
        {
          code: 80,
          ignorePattern: "^import\\s|^\\s*\\} from ",
          ignoreUrls: true,
          ignoreRegExpLiterals: true,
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
