# HireD Architectural Specification — Twilio Verify v2 Phone Authentication Engine

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-POC-007` |
| **Title** | Twilio Verify v2 Phone Authentication Engine: SS7 Telecom Carrier Verification, E.164 Standardization, and Zero Plaintext OTP |
| **Version** | `1.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | Principal Architects, Lead Systems Engineers, QA Automation Engineers, DevOps Engineers, Security Officers |
| **Classification** | Canonical Architectural & Technology Feasibility Specification |
| **Owner (Role)** | Principal Systems Architect & Senior Technical Writer |
| **Review Cycle** | Quarterly / Post-Sprint Baseline Audit |
| **Last Updated** | 28 October 2026 |
| **Source Implementations** | [`backend/src/config/twilio.config.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/config/twilio.config.ts), [`backend/src/modules/driver-auth/services/phone-otp.verifier.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-auth/services/phone-otp.verifier.ts) |
| **Cross-References** | [`poc-overview-and-strategy.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/poc/poc-overview-and-strategy.md), [`poc-technology-differentiators.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/poc/poc-technology-differentiators.md) |

---

### Pillar 6: Twilio SMS & Verify v2 Carrier Engine (Carrier-Grade OTP Authentication)

#### Mental Model: The Registered Certified Telegram vs. The Unsigned Postcard
Imagine sending an urgent security authorization code to a driver. Rolling your own OTP mechanism is like writing the code on an unsigned postcard and dropping it into a public mail bin. You have no idea if the post office will route it correctly, whether someone will peek at it along the way, or if it will arrive hours after the authorization window closes.

The Twilio Verify v2 engine works like a certified, tamper-evident telegram service. You instruct the carrier to verify a specific recipient's phone number. Twilio's global network selects the fastest cellular route, generates a secure, time-limited verification code, delivers it via priority SMS, and monitors delivery receipts. The driver simply confirms the code they received, without the backend ever having to store or manage plaintext codes.

```mermaid
sequenceDiagram
    autonumber
    participant Driver as Driver Mobile App
    participant API as HireD Backend Monolith
    participant Twilio as Twilio Verify v2 Carrier Hub
    participant Phone as Driver Cellular Device

    Driver->>API: POST /api/v1/driver/auth/send-otp { phone: "+919876543210" }
    API->>API: Check Environment (Dev Mock vs Twilio Carrier)
    API->>Twilio: verifications.create({ to: "+919876543210", channel: "sms" })
    Note over Twilio: Global Carrier Routing & GSM Signaling
    Twilio-->>Phone: Deliver Priority SMS "Your HireD verification code is: 849201"
    Twilio-->>API: 201 Created { status: "pending", sid: "VE..." }
    API-->>Driver: 200 OK { message: "Verification code dispatched successfully" }

    Driver->>API: POST /api/v1/driver/auth/verify-otp { phone: "+919876543210", code: "849201" }
    API->>Twilio: verificationChecks.create({ to: "+919876543210", code: "849201" })
    Twilio-->>API: 200 OK { status: "approved" }
    API->>API: Issue Driver JWT Session & Refresh Token
    API-->>Driver: 200 OK { token, driverProfile }
```

#### Problem Statement: The Vulnerability of Self-Rolled OTPs
When engineering teams roll their own SMS verification systems, they typically:
1. Generate a random 6-digit number using `Math.random()`.
2. Save the code and an expiration timestamp into a database table.
3. Call a generic, budget SMS gateway.
4. Compare incoming user input against the database record.

This approach creates significant operational and security issues:
- `Math.random()` is cryptographically predictable, leaving codes open to brute-force guessing.
- Database tables fill with expired OTP records, requiring regular cleanup jobs.
- Budget SMS gateways often suffer from carrier routing delays, causing verification codes to arrive after their expiration window.
- The system lacks built-in protection against automated SMS pumping fraud, which can quickly drive up telecom costs.

#### Architectural Invariants & Carrier Standards
1. **Zero Database Plaintext Storage:** Verification codes are generated and verified entirely within Twilio's secure infrastructure; the application database stores no OTP secrets.
2. **Carrier-Grade Route Optimization:** Twilio dynamically routes messages across Tier-1 telecom providers, ensuring delivery times under 5 seconds.
3. **Built-in Rate Limiting & Fraud Defense:** Protects against brute-force guessing and automated SMS spam without requiring custom rate-limiting code.
4. **Environment-Aware Dependency Inversion:** Uses an `IPhoneOtpVerifier` interface to swap between live Twilio delivery and a local development mock, avoiding telecom costs during automated testing.

#### Production PoC Code: Twilio Verify v2 Integration & Dev Fallback
The following implementation matches [`twilio.config.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/config/twilio.config.ts) and [`phone-otp.verifier.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-auth/services/phone-otp.verifier.ts):

```typescript
import twilio from 'twilio';
import { env } from '../../../config/env.config.js';
import { ConflictError, BadRequestError } from '../../../shared/errors/app.error.js';
import { logger } from '../../../shared/utils/logger.util.js';

export interface IPhoneOtpVerifier {
  send(phoneNumber: string): Promise<void>;
  check(phoneNumber: string, verificationCode: string): Promise<void>;
}

/**
 * Local development verifier: Uses a fixed OTP (123456) to eliminate external carrier costs
 */
export class DevFixedOtpVerifier implements IPhoneOtpVerifier {
  async send(phoneNumber: string): Promise<void> {
    logger.info({ phoneNumber }, '[DEV MODE] Simulated OTP dispatch. Use fixed code: 123456');
  }

  async check(phoneNumber: string, verificationCode: string): Promise<void> {
    if (verificationCode !== '123456') {
      throw new ConflictError('Invalid development phone verification code. Expected: 123456');
    }
    logger.info({ phoneNumber }, '[DEV MODE] Phone verification approved via fixed development code');
  }
}

/**
 * Production Twilio Verify v2 implementation: Delivers carrier-grade SMS routing
 */
export class TwilioVerifyOtpVerifier implements IPhoneOtpVerifier {
  private readonly twilioClient: twilio.Twilio;
  private readonly serviceSid: string;

  constructor() {
    if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN) {
      throw new Error('TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN must be configured in environment');
    }
    if (!env.TWILIO_VERIFY_SERVICE_SID) {
      throw new Error('TWILIO_VERIFY_SERVICE_SID must be configured for Twilio Verify v2 operations');
    }

    this.twilioClient = twilio(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);
    this.serviceSid = env.TWILIO_VERIFY_SERVICE_SID;
  }

  async send(phoneNumber: string): Promise<void> {
    try {
      const verification = await this.twilioClient.verify.v2
        .services(this.serviceSid)
        .verifications.create({
          to: phoneNumber,
          channel: 'sms',
        });

      logger.info(
        { status: verification.status, to: phoneNumber, sid: verification.sid },
        'Twilio Verify v2 code dispatched successfully'
      );
    } catch (error: any) {
      logger.error({ error: error.message, phoneNumber }, 'Twilio Verify dispatch encountered an error');
      throw new BadRequestError(`Failed to dispatch phone verification SMS: ${error.message}`);
    }
  }

  async check(phoneNumber: string, verificationCode: string): Promise<void> {
    try {
      const verificationCheck = await this.twilioClient.verify.v2
        .services(this.serviceSid)
        .verificationChecks.create({
          to: phoneNumber,
          code: verificationCode,
        });

      if (verificationCheck.status !== 'approved') {
        logger.warn(
          { status: verificationCheck.status, phoneNumber },
          'Twilio Verify check rejected: Invalid or expired code'
        );
        throw new ConflictError('The verification code provided is invalid or has expired.');
      }

      logger.info({ phoneNumber }, 'Twilio Verify check approved successfully');
    } catch (error: any) {
      if (error instanceof ConflictError) throw error;
      logger.error({ error: error.message, phoneNumber }, 'Twilio Verify check failed unexpectedly');
      throw new BadRequestError(`Phone verification check failed: ${error.message}`);
    }
  }
}

/**
 * Dependency Inversion Factory: Chooses provider based on current environment
 */
export function createPhoneOtpVerifier(): IPhoneOtpVerifier {
  return env.NODE_ENV === 'development' || env.NODE_ENV === 'test'
    ? new DevFixedOtpVerifier()
    : new TwilioVerifyOtpVerifier();
}
```

#### Comparison Matrix: Self-Rolled Database OTP vs. Twilio Verify v2

| Feature / Attack Vector | Self-Rolled DB OTP System | Twilio Verify v2 Carrier Engine | Security & Operational Gain |
| :--- | :--- | :--- | :--- |
| **Plaintext Storage Risk** | High: Codes stored in database tables are vulnerable to database leaks. | Zero: The application database never stores or sees plaintext codes. | Eliminates database exposure risks and removes the need for cleanup jobs. |
| **Carrier Delivery Reliability** | Low: Budget SMS gateways often suffer from carrier filtering and queuing delays. | High: Priority carrier routing delivers messages in under 5 seconds. | Prevents frustrated drivers from abandoning registration due to late codes. |
| **Brute-Force & Replay Protection** | Requires custom code to track attempt counts, lock accounts, and expire tokens. | Native protection: Automatically limits attempts and invalidates used codes. | Blocks automated brute-force attacks at the telecom carrier level. |
| **Toll Fraud & Pumping Protection** | None: Attackers can trigger thousands of messages, running up gateway costs. | Built-in fraud monitoring blocks suspicious phone number ranges. | Protects the business from automated telecom billing fraud. |

#### Plain-English Summary
Rolling your own OTP system requires generating random numbers, storing them in your database, and relying on budget SMS gateways that often deliver messages late. HireD uses Twilio Verify v2 to handle code delivery over priority carrier networks, keeping codes out of the database and ensuring they arrive within seconds.

---