module.exports = {
  presets: ['module:@react-native/babel-preset'],
  overrides: [
    {
      // Legacy WatermelonDB decorators need class field lowering before TypeScript stripping.
      test: /[/\\]src[/\\]core[/\\]database[/\\]models[/\\].*\.ts$/,
      presets: [['module:@react-native/babel-preset', { unstable_transformProfile: 'default' }]],
    },
  ],
  plugins: [
    [
      'module:react-native-dotenv',
      {
        moduleName: '@env',
        path: '.env',
        blacklist: null,
        whitelist: null,
        safe: false,
        allowUndefined: true,
      },
    ],
    [
      'module-resolver',
      {
        root: ['./src'],
        extensions: ['.ios.js', '.android.js', '.js', '.ts', '.tsx', '.json'],
      },
    ],
    ['@babel/plugin-proposal-decorators', { legacy: true }],
    [
      'react-native-worklets/plugin',
      {
        relativeSourceLocation: true,
      },
    ],
  ],
};
