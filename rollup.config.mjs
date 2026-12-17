import typescript from "@rollup/plugin-typescript";
import { dts } from "rollup-plugin-dts";

// One entry. React, React Native, the native libraries and the sibling packages are peers: an
// app installs them once, so they are never bundled.
const external = [
  /^react($|\/)/,
  /^react-native($|\/)/,
  /^react-native-keychain($|\/)/,
  /^react-native-mmkv($|\/)/,
  /^react-native-permissions($|\/)/,
  /^@react-native-community\/netinfo($|\/)/,
  /^@react-native-clipboard\/clipboard($|\/)/,
  /^@react-native-documents\/picker($|\/)/,
  /^react-native-blob-util($|\/)/,
  /^@tanstack\/react-query($|\/)/,
  /^@handijitcom\/api-client($|\/)/,
  /^@handijitcom\/ui-native($|\/)/,
];
const input = "./lib/index.ts";

export default [
  {
    input,
    external,
    output: [
      { file: "./build/index.mjs", format: "es", sourcemap: true },
      {
        file: "./build/index.cjs",
        format: "cjs",
        exports: "named",
        interop: "auto",
        sourcemap: true,
      },
    ],
    plugins: [typescript({ tsconfig: "./tsconfig.json", noEmitOnError: true })],
  },
  {
    input,
    external,
    output: [
      { file: "./build/index.d.ts", format: "es" },
      { file: "./build/index.d.mts", format: "es" },
    ],
    plugins: [dts({ tsconfig: "./tsconfig.json" })],
  },
];
