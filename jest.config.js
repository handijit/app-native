// Jest, not Vitest: React Native's own test environment (istisna: NPM_PACKAGE §1/§12 Vitest →
// Jest for React Native packages; gerekçe: RN's Flow sources and native module mocks only run
// under @react-native/jest-preset; sahibin kararı, 15 Aralık 2026).
module.exports = {
  preset: "@react-native/jest-preset",
  clearMocks: true,
  restoreMocks: true,
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  testMatch: ["<rootDir>/__tests__/**/*.test.{ts,tsx}"],
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?|react-native-svg|react-native-safe-area-context|@handijitcom)/)",
  ],
  collectCoverageFrom: ["lib/**/*.{ts,tsx}", "!lib/index.ts"],
  // The level of @handijitcom/ui-native (NPM_PACKAGE §22): about two points under the measured
  // value and never lowered.
  coverageThreshold: {
    global: { lines: 95, functions: 95, branches: 90, statements: 95 },
  },
};
