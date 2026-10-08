import twilio from 'twilio';
import { env } from './env.config.js';

// Twilio sends and checks the phone OTP.
export const twilioClient = twilio(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);
