import { defineConfig } from 'eslint/config';
import frontendConfig from '../frontend/eslint.config.js';

export default defineConfig(
  { ignores: ['.expo/**', 'dist/**'] },
  frontendConfig,
  { files: ['metro.config.js'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
);
