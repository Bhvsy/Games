import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'src/**/*', 'server.ts', 'vite.config.ts', 'public/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
