function preserveReactNativeFetch({ types }) {
  return {
    name: 'moneykeeper-preserve-react-native-fetch',
    visitor: {
      MemberExpression(path, state) {
        // The RN CLI project does not use Expo CLI's environment inlining.
        const filename = state.filename || '';
        if (
          /[/\\]node_modules[/\\]expo[/\\](src|build)[/\\]winter[/\\]runtime\.native\.[jt]s$/.test(
            filename,
          ) &&
          path.matchesPattern('process.env.EXPO_PUBLIC_USE_RN_FETCH')
        ) {
          path.replaceWith(types.stringLiteral('1'));
        }
      },
    },
  };
}

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    preserveReactNativeFetch,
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
    [
      'react-native-worklets/plugin',
      {
        relativeSourceLocation: true,
      },
    ],
  ],
};
