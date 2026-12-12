/** Per-app identity. Every storage key and the database name derive from this. */
export const APP_CONFIG = {
  name: 'Splitly',
  storagePrefix: 'shared-expenses',
  databaseName: 'shared-expenses.db',
  accent: {
    light: '#EA580C',
    lightSoft: '#FFEDD5',
    dark: '#FDBA74',
    darkSoft: '#3A2210',
  },
} as const;
