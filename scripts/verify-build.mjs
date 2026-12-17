// Checks the build: it imports only the peers an app provides, the ES module and CommonJS files
// export the same names, and every path package.json promises exists. React Native's sources do
// not load in Node, so the names are read from the files instead of importing them.
import { existsSync, readFileSync } from "node:fs";

const ALLOWED = [
  /^react$/,
  /^react\/jsx-runtime$/,
  /^react-native$/,
  /^react-native-keychain$/,
  /^react-native-mmkv$/,
  /^react-native-permissions$/,
  /^@react-native-community\/netinfo$/,
  /^@react-native-clipboard\/clipboard$/,
  /^@react-native-documents\/picker$/,
  /^react-native-blob-util$/,
  /^@tanstack\/react-query$/,
  /^@handijitcom\/api-client$/,
  /^@handijitcom\/api-client\/(errors|version)$/,
  /^@handijitcom\/ui-native$/,
];
const failures = [];

const esm = readFileSync("build/index.mjs", "utf8");
const cjs = readFileSync("build/index.cjs", "utf8");
const specifiers = new Set([
  ...[...esm.matchAll(/^import\s[\s\S]*?from\s+["']([^"']+)["'];?$/gm)].map(
    (m) => m[1]
  ),
  ...[...esm.matchAll(/^import\s+["']([^"']+)["'];?$/gm)].map((m) => m[1]),
  ...[...cjs.matchAll(/require\(["']([^"']+)["']\)/g)].map((m) => m[1]),
]);
for (const specifier of specifiers) {
  if (!ALLOWED.some((pattern) => pattern.test(specifier))) {
    failures.push(
      `build/index: imports "${specifier}", which an app may not have`
    );
  }
}

const esmNames = (
  /export \{([^}]*)\};?\s*(\/\/# sourceMappingURL=.*)?\s*$/.exec(esm)?.[1] ?? ""
)
  .split(",")
  .map((part) =>
    part
      .trim()
      .split(/\s+as\s+/)
      .pop()
  )
  .filter(Boolean)
  .sort();
const cjsNames = [...cjs.matchAll(/^exports\.([A-Za-z_$][\w$]*) = /gm)]
  .map((m) => m[1])
  .sort();
if (
  esmNames.length === 0 ||
  JSON.stringify(esmNames) !== JSON.stringify(cjsNames)
) {
  failures.push(
    `ESM and CJS export different names:\n  esm ${esmNames.join(", ")}\n  cjs ${cjsNames.join(", ")}`
  );
}

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const paths = new Set([pkg.main, pkg.module, pkg.types, pkg["react-native"]]);
const walk = (node) => {
  if (typeof node === "string") paths.add(node);
  else if (node && typeof node === "object") Object.values(node).forEach(walk);
};
walk(pkg.exports);
for (const path of paths) {
  if (path && !existsSync(path))
    failures.push(`package.json promises ${path}, which is not built`);
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log(
  `verify-build: ${esmNames.length} exports, imports limited to the peers, every promised path exists`
);
