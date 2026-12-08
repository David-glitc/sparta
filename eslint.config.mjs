// Strict lint for SPARTA. Run with `npm run lint`; `npm run check` runs it with the tsgo typecheck.
// next.config.ts skips both during `next build`, so a passing build proves neither.
import { FlatCompat } from "@eslint/eslintrc";
import tseslint from "typescript-eslint";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

export default tseslint.config(
  {
    // video/ is a separate Remotion project with its own package.json and tsconfig (the app's
    // tsconfig excludes it too); its dependencies are not installed here, so it is not linted here.
    ignores: [".next/**", ".open-next/**", ".wrangler/**", "node_modules/**", "public/**", "video/**", "next-env.d.ts"],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: {
      reportUnusedDisableDirectives: "error",
    },
    rules: {
      // No any: not written, and not flowing in from JSON, catch clauses or untyped libraries.
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unsafe-assignment": "error",
      "@typescript-eslint/no-unsafe-member-access": "error",
      "@typescript-eslint/no-unsafe-call": "error",
      "@typescript-eslint/no-unsafe-return": "error",
      "@typescript-eslint/no-unsafe-argument": "error",
      "@typescript-eslint/use-unknown-in-catch-callback-variable": "error",

      // Promises: an unhandled rejection in a route or click handler fails silently.
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": ["error", { checksVoidReturn: { attributes: false } }],

      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      // Template literals with numbers are everywhere in price and score labels.
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],

      // next/image exists to serve resized, optimised images. next.config.ts sets
      // images.unoptimized because the Cloudflare Workers build has no image optimiser, so
      // next/image would emit the same <img> with more markup. Avatars are 256px data URIs anyway.
      "@next/next/no-img-element": "off",

      "react-hooks/exhaustive-deps": "error",
      // `x != null` is the one loose comparison allowed: it means "not null and not undefined".
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-console": ["error", { allow: ["warn", "error"] }],

      // Parsed JSON is `unknown` (src/types/strict-json.d.ts); casting it would undo that. Read it
      // with the helpers in src/lib/json-guards.ts instead.
      "no-restricted-syntax": [
        "error",
        {
          selector: "TSAsExpression > AwaitExpression > CallExpression[callee.property.name='json']",
          message: "Don't cast a JSON body; check it with a reader from src/lib/json-guards.ts.",
        },
        {
          selector: "TSAsExpression > CallExpression[callee.object.name='JSON'][callee.property.name='parse']",
          message: "Don't cast JSON.parse; check the value with a reader from src/lib/json-guards.ts.",
        },
      ],
    },
  },
  {
    // scripts/ holds command-line tools run with node; printing to the terminal is their output.
    files: ["scripts/**"],
    rules: { "no-console": "off" },
  },
  {
    // Plain JS config files are outside the TypeScript project.
    files: ["**/*.{js,mjs,cjs}"],
    ...tseslint.configs.disableTypeChecked,
  }
);
