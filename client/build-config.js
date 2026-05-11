const fs = require('fs');
const path = require('path');

const readEnvFile = filePath => {
  if (!fs.existsSync(filePath)) return {};

  return fs
    .readFileSync(filePath, 'utf8')
    .split(/\r?\n/)
    .reduce((env, line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return env;

      const index = trimmed.indexOf('=');
      if (index === -1) return env;

      const key = trimmed.slice(0, index).trim();
      let value = trimmed.slice(index + 1).trim();

      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }

      env[key] = value;
      return env;
    }, {});
};

const localEnv = {
  ...readEnvFile(path.resolve(__dirname, '.env')),
  ...readEnvFile(path.resolve(__dirname, '.env.local'))
};

const env = {
  ...localEnv,
  ...process.env
};

const firstEnv = (...names) => {
  for (const name of names) {
    if (env[name]) return env[name];
  }
  return '';
};

const stripTrailingSlash = value => value.replace(/\/$/, '');

const apiBaseUrl = stripTrailingSlash(
  firstEnv('API_BASE_URL', 'VITE_API_BASE_URL', 'NEXT_PUBLIC_API_BASE_URL')
);

const firebaseConfig = {
  apiKey: firstEnv('FIREBASE_API_KEY', 'VITE_FIREBASE_API_KEY', 'NEXT_PUBLIC_FIREBASE_API_KEY'),
  authDomain: firstEnv('FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_AUTH_DOMAIN', 'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN'),
  databaseURL: firstEnv('FIREBASE_DATABASE_URL', 'VITE_FIREBASE_DATABASE_URL', 'NEXT_PUBLIC_FIREBASE_DATABASE_URL'),
  projectId: firstEnv('FIREBASE_PROJECT_ID', 'VITE_FIREBASE_PROJECT_ID', 'NEXT_PUBLIC_FIREBASE_PROJECT_ID'),
  storageBucket: firstEnv('FIREBASE_STORAGE_BUCKET', 'VITE_FIREBASE_STORAGE_BUCKET', 'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: firstEnv(
    'FIREBASE_MESSAGING_SENDER_ID',
    'VITE_FIREBASE_MESSAGING_SENDER_ID',
    'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID'
  ),
  appId: firstEnv('FIREBASE_APP_ID', 'VITE_FIREBASE_APP_ID', 'NEXT_PUBLIC_FIREBASE_APP_ID'),
  measurementId: firstEnv(
    'FIREBASE_MEASUREMENT_ID',
    'VITE_FIREBASE_MEASUREMENT_ID',
    'NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID'
  )
};

const missingFirebaseKeys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'].filter(
  key => !firebaseConfig[key]
);

if (missingFirebaseKeys.length > 0) {
  throw new Error(`Missing Firebase web config values: ${missingFirebaseKeys.join(', ')}`);
}

const config = `window.WRISTCANDY_CONFIG = {
  API_BASE_URL: ${JSON.stringify(apiBaseUrl)},
  FIREBASE: ${JSON.stringify(firebaseConfig, null, 2)}
};
`;

fs.writeFileSync(path.join(__dirname, 'config.js'), config);
console.log(`WristCandy client config written. API_BASE_URL configured: ${Boolean(apiBaseUrl)}`);
