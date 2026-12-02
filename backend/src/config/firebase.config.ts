import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { applicationDefault, cert, getApps, initializeApp, App } from 'firebase-admin/app';
import { getAuth, Auth } from 'firebase-admin/auth';
import { getMessaging, Messaging } from 'firebase-admin/messaging';
import { logger } from '../shared/utils/logger.util.js';

function resolveCredential() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      return cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
    } catch (e) {
      logger.warn({ err: e }, 'Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON');
    }
  }

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    const credPath = resolve(process.cwd(), process.env.GOOGLE_APPLICATION_CREDENTIALS);
    if (existsSync(credPath)) {
      try {
        return cert(JSON.parse(readFileSync(credPath, 'utf8')));
      } catch (e) {
        logger.warn({ err: e, credPath }, 'Failed to parse GOOGLE_APPLICATION_CREDENTIALS JSON');
      }
    } else {
      logger.warn(
        { configuredPath: process.env.GOOGLE_APPLICATION_CREDENTIALS, resolvedPath: credPath },
        'Configured GOOGLE_APPLICATION_CREDENTIALS file not found on disk. Push notifications will be disabled.'
      );
      return undefined;
    }
  }

  // Cloud environments (Cloud Run, GKE, App Engine) supply ambient ADC credentials.
  const isGcpEnvironment = Boolean(
    process.env.K_SERVICE ||
      process.env.GAE_ENV ||
      process.env.GOOGLE_CLOUD_PROJECT ||
      process.env.GCP_PROJECT
  );

  if (isGcpEnvironment) {
    try {
      return applicationDefault();
    } catch {
      return undefined;
    }
  }

  return undefined;
}

function initializeFirebaseApp(): App | null {
  if (getApps().length > 0) {
    return getApps()[0];
  }

  const credential = resolveCredential();
  if (!credential) {
    logger.warn(
      'Firebase Admin is not configured with service account credentials. Push notifications via FCM will be disabled until valid credentials are provided.'
    );
    return null;
  }

  try {
    return initializeApp({ credential });
  } catch (err) {
    logger.warn({ err }, 'Failed to initialize Firebase Admin app');
    return null;
  }
}

const app = initializeFirebaseApp();

export const firebaseAuth = app ? getAuth(app) : (null as unknown as Auth);
export const firebaseMessaging = app ? getMessaging(app) : (null as unknown as Messaging);


