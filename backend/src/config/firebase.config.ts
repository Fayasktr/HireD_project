import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getMessaging } from 'firebase-admin/messaging';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Use service-account JSON in production, or Google application credentials locally.
// Load the local service account when its path is configured.
const credential = process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  ? cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON))
  : process.env.GOOGLE_APPLICATION_CREDENTIALS
    ? cert(JSON.parse(readFileSync(resolve(process.cwd(), process.env.GOOGLE_APPLICATION_CREDENTIALS), 'utf8')))
    : applicationDefault();

const app = getApps()[0] ?? initializeApp({ credential });

export const firebaseAuth = getAuth(app);
export const firebaseMessaging = getMessaging(app);
