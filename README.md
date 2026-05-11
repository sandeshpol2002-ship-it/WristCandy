# WristCandy

WristCandy is split for deployment as a static frontend on Vercel and an Express API on Render.

## Project Structure

```text
client/   Static HTML, CSS, browser JavaScript, Firebase browser config, videos, Vercel config
server/   Express API, Firebase Admin SDK, AWS S3 uploads, Render config support
```

Firebase Admin values stay in `server/.env` for local development and are ignored by Git.
The browser Firebase config is generated into `client/config.js` from environment variables. Do not edit `config.js` by hand.

## Local Development

1. Install backend packages:
   ```bash
   cd server
   npm install
   ```
2. Keep `server/.env` in place with Firebase Admin and AWS values.
3. Generate the browser config:
   ```bash
   cd ../client
   node build-config.js
   ```
4. Start the API and local static site:
   ```bash
   cd ../server
   npm run dev
   ```
5. Open `http://localhost:3000`.

The root `start-local.bat` and `start-local.sh` scripts also start the backend from the new `server/` folder.

## Firestore Rules

Cart, checkout, orders, enquiries, and admin dashboard access depend on Firestore rules. Publish the included rules once before testing the full user flow:

```bash
firebase login
firebase use wrist-candy
firebase deploy --only firestore:rules
```

If you prefer the Firebase Console, paste the contents of `firestore.rules` into Firestore Database > Rules, then publish.

## Deploy API To Render

Use `render.yaml` from the repository root, or create a Render Web Service with:

- Root Directory: `server`
- Build Command: `npm ci`
- Start Command: `npm start`
- Health Check Path: `/health`

Set these Render environment variables:

```text
NODE_ENV=production
CORS_ORIGIN=https://your-vercel-domain.vercel.app
FIREBASE_PROJECT_ID=<firebase-project-id>
FIREBASE_CLIENT_EMAIL=<firebase-service-account-client-email>
FIREBASE_PRIVATE_KEY=<firebase-service-account-private-key-with-\n-line-breaks>
AWS_ACCESS_KEY_ID=<your value>
AWS_SECRET_ACCESS_KEY=<your value>
AWS_REGION=<your value>
S3_BUCKET_NAME=<your value>
```

Do not add the service account JSON file to Render. Use the split values above. If Render has trouble with multiline private keys, use `FIREBASE_PRIVATE_KEY_BASE64` instead of `FIREBASE_PRIVATE_KEY`.

## Deploy Client To Vercel

Create a Vercel project with:

- Root Directory: `client`
- Build Command: `npm run build`
- Output Directory: `.`

Set this Vercel environment variable:

```text
API_BASE_URL=https://your-render-service.onrender.com/api
FIREBASE_API_KEY=<firebase-web-api-key>
FIREBASE_AUTH_DOMAIN=<firebase-auth-domain>
FIREBASE_DATABASE_URL=<firebase-realtime-db-url>
FIREBASE_PROJECT_ID=<firebase-project-id>
FIREBASE_STORAGE_BUCKET=<firebase-storage-bucket>
FIREBASE_MESSAGING_SENDER_ID=<firebase-sender-id>
FIREBASE_APP_ID=<firebase-web-app-id>
FIREBASE_MEASUREMENT_ID=<firebase-measurement-id>
```

The Vercel build writes `client/config.js`, which tells the browser app where Firebase and the Render API live. These are frontend Firebase web values only, not Firebase Admin credentials.

## Useful Server Scripts

```bash
npm run dev
npm run test:aws
npm run seed:brands
npm run set-admin -- user@example.com
```
