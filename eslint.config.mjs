import { library } from "@handijitcom/config/eslint";

const REACT_FILES = ["lib/**/*.{ts,tsx}", "__tests__/**/*.{ts,tsx}"];
// The native libraries are reached through lib/native/ only (REACT_NATIVE_APP §11, §16): one
// adapter per library, one mock per adapter in the tests.
const NATIVE_LIBRARIES = [
  "react-native-keychain",
  "react-native-mmkv",
  "react-native-permissions",
  "@react-native-community/netinfo",
  "@react-native-clipboard/clipboard",
  "@react-native-documents/picker",
  "react-native-blob-util",
];

export default [
  ...library({
    rootDir: import.meta.dirname,
    react: REACT_FILES,
    ignores: ["babel.config.js", "jest.config.js"],
  }),
  {
    files: ["lib/**/*.{ts,tsx}"],
    ignores: ["lib/native/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: NATIVE_LIBRARIES.map((name) => ({
            regex: `^${name.replace("/", "\\/")}(/.*)?$`,
            message: "Native libraries are used through lib/native/ only.",
          })),
        },
      ],
      // Colours live only in the theme: a literal colour in a screen is a bug.
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/^#[0-9a-fA-F]{3,8}$/]",
          message: "No colour literals; read a colour role from useTheme().",
        },
      ],
    },
  },
];
