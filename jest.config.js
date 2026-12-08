module.exports = {
  preset: '@react-native/jest-preset',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  moduleNameMapper: {
    '\\.svg$': '<rootDir>/scripts/jest/svgMock.js',
  },
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native(?:-[^/]+)?|@react-native(?:-community)?|@react-navigation|react-redux|@reduxjs|redux|reselect|immer|standard-navigation|use-sync-external-store)(/|$))',
  ],
};
