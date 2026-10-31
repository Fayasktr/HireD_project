# HireD Architectural Specification — SimpleWebAuthn FIDO2 Biometric Passkey Engine

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-POC-004` |
| **Title** | SimpleWebAuthn FIDO2 Biometric Passkey Engine: Hardware-Backed Biometric Authentication, TPM Challenge-Response, and Anti-Phishing |
| **Version** | `1.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | Principal Architects, Lead Systems Engineers, QA Automation Engineers, DevOps Engineers, Security Officers |
| **Classification** | Canonical Architectural & Technology Feasibility Specification |
| **Owner (Role)** | Principal Systems Architect & Senior Technical Writer |
| **Review Cycle** | Quarterly / Post-Sprint Baseline Audit |
| **Last Updated** | 28 October 2026 |
| **Source Implementations** | [`backend/src/modules/company-auth/services/company-passkey.service.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-auth/services/company-passkey.service.ts) |
| **Cross-References** | [`poc-overview-and-strategy.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/poc/poc-overview-and-strategy.md), [`poc-technology-differentiators.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/poc/poc-technology-differentiators.md) |

---

### Pillar 7: SimpleWebAuthn / FIDO2 Biometric Passkeys (Hardware-Backed Biometrics)

#### Mental Model: The Biometric Fingerprint Scanner vs. The Paper Door Key
Imagine securing a corporate headquarters. A password is like a paper key with a combination code written on it. Anyone who glimpses the paper, snaps a photo of it, or tricks an employee into revealing it can use it to enter the building.

FIDO2 Biometric Passkeys work like an integrated biometric scanner built directly into the user's phone or computer. The server holds only a public lock design (the public key). The user's device holds the private biometric key inside an isolated hardware vault (such as Apple's Secure Enclave or a Windows Hello TPM chip). The key never leaves the device. To log in, the user confirms their presence with a fingerprint or face scan. The device signs a one-time cryptographic challenge and returns it to the server, authenticating the user without transmitting any sensitive secrets.

```mermaid
sequenceDiagram
    autonumber
    participant Admin as Corporate Fleet Admin
    participant Browser as Web Browser (FIDO2 Client)
    participant API as HireD Backend Monolith
    participant DB as PostgreSQL Database

    Admin->>Browser: Click "Sign in with Biometric Passkey"
    Browser->>API: POST /api/v1/company-auth/passkey/login-options { email }
    API->>API: Generate Cryptographic Challenge (SimpleWebAuthn)
    API->>DB: Store Challenge in Session Cache (5 min TTL)
    API-->>Browser: Return PublicKeyCredentialRequestOptionsJSON
    
    Browser->>Admin: Prompt TouchID / Windows Hello / FaceID
    Admin->>Browser: Scan Biometric (Device verifies user locally)
    Note over Browser: Hardware Secure Enclave signs challenge using Private Key
    
    Browser->>API: POST /api/v1/company-auth/passkey/login-verify { credentialResponse }
    API->>DB: Fetch Stored Passkey Public Key & Counter for Company
    API->>API: verifyAuthenticationResponse(credential, expectedChallenge, publicKey)
    Note over API: Cryptographic Verification Validates Signature & Counter
    API->>DB: Update Passkey Counter (Replay Protection)
    API->>API: Issue Corporate Admin JWT Session
    API-->>Browser: 200 OK { token, companyProfile }
```

#### Problem Statement: The Weakness of Shared Corporate Passwords
In B2B logistics, corporate accounts manage high-value fleet operations, including custom pricing tiers, automated billing, and private delivery manifests. Relying solely on traditional passwords creates serious vulnerabilities:
1. **Credential Sharing Across Shifts:** Employees frequently share passwords on sticky notes, making it impossible to establish individual accountability in audit logs.
2. **Phishing and Lookalike Portals:** Attackers can set up convincing login pages to capture passwords and multi-factor codes.
3. **Credential Stuffing:** When staff reuse passwords across personal and work services, third-party data breaches expose corporate accounts to automated credential stuffing attacks.

#### Architectural Invariants & FIDO2 Cryptography
1. **Phishing-Proof Authentication:** Passkeys cryptographically bind to the specific domain origin (e.g., `portal.hiredlogistics.com`), ensuring credentials cannot be submitted to lookalike phishing sites.
2. **Asymmetric Hardware Security:** Private keys never leave the user device's hardware security module (TPM, Secure Enclave); the server stores only the public key.
3. **Replay Protection via Counters:** Each passkey use increments a hardware counter. If the server receives a counter value lower than or equal to the previous login, it rejects the request as a replay attack.
4. **Attestation & Transport Metadata:** Stores credential transport metadata (USB, NFC, Internal BLE) to support smooth authentication across modern mobile and desktop browsers.

#### Production PoC Code: SimpleWebAuthn Registration & Verification
The following implementation matches [`company-passkey.service.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-auth/services/company-passkey.service.ts):

```typescript
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
} from '@simplewebauthn/server';
import { env } from '../../../config/env.config.js';
import { NotFoundError, UnauthorizedError, ConflictError } from '../../../shared/errors/app.error.js';

export interface StoredPasskey {
  id: string;
  companyId: string;
  credentialId: string;
  publicKey: Buffer;
  counter: number;
  transports?: string[];
}

export interface ICompanyPasskeyRepository {
  findCompanyById(id: string): Promise<{ id: string; contactEmail: string; companyName: string } | null>;
  findPasskeysByCompanyId(companyId: string): Promise<StoredPasskey[]>;
  findPasskeyByCredentialId(credentialId: string): Promise<StoredPasskey | null>;
  saveChallenge(companyId: string, challenge: string, expiresAt: Date): Promise<void>;
  getChallenge(companyId: string): Promise<{ challenge: string; expiresAt: Date } | null>;
  saveNewPasskey(data: Omit<StoredPasskey, 'id'> & { deviceName: string }): Promise<StoredPasskey>;
  updatePasskeyCounter(credentialId: string, newCounter: number): Promise<void>;
}

export class CompanyPasskeyService {
  constructor(private readonly repository: ICompanyPasskeyRepository) {}

  /**
   * Generates FIDO2 registration options to initiate passkey enrollment
   */
  public async generateRegistrationOptions(companyId: string): Promise<PublicKeyCredentialCreationOptionsJSON> {
    const company = await this.repository.findCompanyById(companyId);
    if (!company) {
      throw new NotFoundError('Company', companyId);
    }

    const existingPasskeys = await this.repository.findPasskeysByCompanyId(companyId);

    const options = await generateRegistrationOptions({
      rpName: env.WEBAUTHN_RP_NAME || 'HireD Enterprise Logistics',
      rpID: env.WEBAUTHN_RP_ID || 'localhost',
      userName: company.contactEmail,
      userDisplayName: company.companyName,
      attestationType: 'none',
      excludeCredentials: existingPasskeys.map((passkey) => ({
        id: passkey.credentialId,
        transports: passkey.transports as any,
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
        authenticatorAttachment: 'platform', // Platform-attached (FaceID, TouchID, Windows Hello)
      },
    });

    // Store challenge in database cache with 5-minute expiration
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await this.repository.saveChallenge(companyId, options.challenge, expiresAt);

    return options;
  }

  /**
   * Verifies the hardware registration response and saves the public key
   */
  public async verifyRegistration(
    companyId: string,
    response: RegistrationResponseJSON,
    deviceName: string
  ): Promise<StoredPasskey> {
    const challengeRecord = await this.repository.getChallenge(companyId);
    if (!challengeRecord || challengeRecord.expiresAt < new Date()) {
      throw new UnauthorizedError('WebAuthn registration challenge has expired or does not exist');
    }

    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: challengeRecord.challenge,
      expectedOrigin: env.FRONTEND_URL,
      expectedRPID: env.WEBAUTHN_RP_ID || 'localhost',
      requireUserVerification: true,
    });

    if (!verification.verified || !verification.registrationInfo) {
      throw new UnauthorizedError('Biometric passkey registration verification failed');
    }

    const { credential, credentialPublicKey, counter } = verification.registrationInfo;

    // Persist new public key record; the private key remains secure on the user device
    return await this.repository.saveNewPasskey({
      companyId,
      credentialId: credential.id,
      publicKey: Buffer.from(credentialPublicKey),
      counter,
      transports: response.response.transports,
      deviceName,
    });
  }

  /**
   * Verifies an incoming biometric login challenge response
   */
  public async verifyAuthentication(
    companyId: string,
    response: AuthenticationResponseJSON
  ): Promise<{ success: boolean }> {
    const challengeRecord = await this.repository.getChallenge(companyId);
    if (!challengeRecord || challengeRecord.expiresAt < new Date()) {
      throw new UnauthorizedError('WebAuthn login challenge has expired');
    }

    const passkey = await this.repository.findPasskeyByCredentialId(response.id);
    if (!passkey || passkey.companyId !== companyId) {
      throw new UnauthorizedError('Passkey credential not recognized for this corporate account');
    }

    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challengeRecord.challenge,
      expectedOrigin: env.FRONTEND_URL,
      expectedRPID: env.WEBAUTHN_RP_ID || 'localhost',
      authenticator: {
        credentialPublicKey: passkey.publicKey,
        credentialID: passkey.credentialId,
        counter: passkey.counter,
      },
      requireUserVerification: true,
    });

    if (!verification.verified) {
      throw new UnauthorizedError('Biometric signature verification failed');
    }

    // Update counter to protect against replay attacks
    await this.repository.updatePasskeyCounter(passkey.credentialId, verification.authenticationInfo.newCounter);

    return { success: true };
  }
}
```

#### Comparison Matrix: Passwords + 2FA vs. FIDO2 / WebAuthn Passkeys

| Security Dimension | Traditional Passwords + SMS/TOTP | FIDO2 / SimpleWebAuthn Passkeys | Enterprise Security Advantage |
| :--- | :--- | :--- | :--- |
| **Phishing Vulnerability** | High: Users can be tricked into entering passwords and TOTP codes on lookalike sites. | Completely immune: Cryptographically bound to the verified website origin. | Prevents account takeovers via spoofed corporate portals. |
| **Credential Storage Risk** | High: Stolen password hashes must be defended using expensive hashing algorithms. | Zero: The server stores only public keys; private keys remain in user device hardware. | Data breaches expose no secrets that can be used to log in. |
| **Authentication Speed** | Low: 15 to 30 seconds to type passwords and fetch multi-factor codes. | High: 1 to 2 seconds using a native TouchID or Windows Hello prompt. | Streamlines portal access for busy logistics operators. |
| **Replay Attack Resistance** | Vulnerable if session tokens or credentials are intercepted in transit. | Built-in: Signed challenges and monotonic counters block replay attempts. | Neutralizes intercepted authentication payloads automatically. |

#### Plain-English Summary
Passwords are like paper keys that can be lost, copied, or stolen. Passkeys use the biometric hardware already built into modern phones and laptops (such as FaceID or fingerprint readers). The device proves your identity using secure cryptographic signatures, allowing you to log in with a touch while ensuring no usable secrets are stored on the server.

---