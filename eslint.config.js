// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    rules: {
      // `useRef(new Animated.Value()).current` and ref-syncing are intentional,
      // standard React Native patterns for imperative animations and loaders.
      'react-hooks/refs': 'off',
      // Loading local database rows into state inside an effect is the intended
      // way to bridge async SQLite reads into the component tree.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
]);
