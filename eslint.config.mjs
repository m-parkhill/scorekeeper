import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

// The app supports Safari 15.0 (browserslist in package.json). TypeScript and SWC downlevel syntax,
// but not runtime APIs or regex features, and Next.js only polyfills a few (Array#at, Object.hasOwn,
// Object.fromEntries). These are the newer ones Safari 15.0 lacks. Method names are matched without
// type information, so a safe call with the same name (Array#at) needs a different spelling.
const SAFARI_15_MISSING_METHODS = [
  "at",
  "findLast",
  "findLastIndex",
  "toSorted",
  "toReversed",
  "toSpliced",
  "with",
  "isWellFormed",
  "toWellFormed",
];
const SAFARI_15_MISSING_STATICS = [
  ["Object", "groupBy"],
  ["Map", "groupBy"],
  ["Promise", "withResolvers"],
  ["Array", "fromAsync"],
];
const SAFARI_15_MESSAGE = "is missing from Safari 15.0, which this app supports; see README.md.";

const safari15Rules = {
  files: ["src/**/*.{ts,tsx}"],
  ignores: ["src/**/*.test.{ts,tsx}"],
  rules: {
    "no-restricted-syntax": [
      "error",
      ...SAFARI_15_MISSING_METHODS.map((name) => ({
        selector: `CallExpression > MemberExpression.callee[property.name="${name}"]`,
        message: `.${name}() ${SAFARI_15_MESSAGE}`,
      })),
      ...SAFARI_15_MISSING_STATICS.map(([owner, name]) => ({
        selector: `MemberExpression[object.name="${owner}"][property.name="${name}"]`,
        message: `${owner}.${name} ${SAFARI_15_MESSAGE}`,
      })),
      {
        selector: 'CallExpression[callee.name="structuredClone"]',
        message: `structuredClone ${SAFARI_15_MESSAGE}`,
      },
      {
        selector: 'Property[key.name="behavior"][value.value="instant"]',
        message: `Scroll behavior "instant" ${SAFARI_15_MESSAGE} Set scrollLeft/scrollTop instead.`,
      },
      {
        selector: "Literal[regex.pattern=/\\(\\?<[=!]/]",
        message: `Regex lookbehind ${SAFARI_15_MESSAGE}`,
      },
    ],
  },
};

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  safari15Rules,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "public/sw.js",
    "next-env.d.ts",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);
