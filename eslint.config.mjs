import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'

export default defineConfig([
  ...nextVitals,
  {
    // Existing React 18 patterns are tracked separately from the Next 16
    // security migration. Keep them visible in review without blocking lint.
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/immutability': 'warn',
      'react/no-unescaped-entities': 'warn',
    },
  },
  globalIgnores(['.next/**', '.worktrees/**', 'node_modules/**', 'out/**', 'build/**', 'next-env.d.ts']),
])
