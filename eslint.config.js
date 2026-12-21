const { defineConfig, globalIgnores } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores(['.expo/**', 'dist/**', 'dist-preview/**', 'expo-env.d.ts', 'supabase/functions/**']),
  expo,
  { files: ['tests/setup.ts'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
]);
