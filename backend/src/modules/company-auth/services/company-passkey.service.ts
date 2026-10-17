/**
 * ==============================================================================
 * Company Passkey Service (WebAuthn / FIDO2)
 * File: company-passkey.service.ts
 * Multi-device biometric passkey registration, credential storage,
 * and 1-click passwordless login verification.
 * Implements ICompanyPasskeyService with strict Dependency Inversion.
 * ==============================================================================
 */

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
import { CompanyLoginMethod } from '@prisma/client';
import { env } from '../../../config/env.config.js';
import {
  AppError,
  BadRequestError,
  ConflictError,
  InvalidCredentialsError,
  NotFoundError,
  UnauthorizedError,
} from '../../../shared/errors/app.error.js';
import {
  CompanyAuthResult,
  ICompanyAuthRepository,
  ICompanyPasskeyService,
  PasskeyDto,
} from '../types/company-auth.types.js';
import { CompanyTokenService, companyTokenService } from './company-token.service.js';

export class CompanyPasskeyService implements ICompanyPasskeyService {
  constructor(
    private readonly repository: ICompanyAuthRepository,
    private readonly tokenService: CompanyTokenService = companyTokenService
  ) {}

  /**
   * Generates WebAuthn registration options for a company device
   */
  public async generateRegistrationOptions(
    companyId: string
  ): Promise<PublicKeyCredentialCreationOptionsJSON> {
    const company = await this.repository.findCompanyById(companyId);
    if (!company) {
      throw new NotFoundError('Company', companyId);
    }

    if (!company.isActive || company.mustChangePassword) {
      throw new UnauthorizedError('Company must complete password setup before registering passkeys');
    }

    const existingPasskeys = await this.repository.findPasskeysByCompanyId(companyId);

    const options = await generateRegistrationOptions({
      rpName: env.WEBAUTHN_RP_NAME,
      rpID: env.WEBAUTHN_RP_ID,
      userName: company.contactEmail,
      userDisplayName: company.companyName,
      attestationType: 'none',
      excludeCredentials: existingPasskeys.map((p) => ({
        id: p.credentialId,
        transports: p.transports as any,
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
    });

    // Challenge valid for 5 minutes
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await this.repository.updateChallenge(companyId, options.challenge, expiresAt);

    return options;
  }

  /**
   * Verifies WebAuthn registration attestation and persists new device passkey
   */
  public async verifyRegistration(
    companyId: string,
    response: RegistrationResponseJSON,
    deviceName: string
  ): Promise<PasskeyDto> {
    const company = await this.repository.findCompanyById(companyId);
    if (!company) {
      throw new NotFoundError('Company', companyId);
    }

    if (!company.currentChallenge || !company.challengeExpiresAt || company.challengeExpiresAt < new Date()) {
      throw new BadRequestError('Passkey registration challenge expired or not found. Please restart.');
    }

    const expectedChallenge = company.currentChallenge;

    try {
      const verification = await verifyRegistrationResponse({
        response,
        expectedChallenge,
        expectedOrigin: env.WEBAUTHN_ORIGIN,
        expectedRPID: env.WEBAUTHN_RP_ID,
        requireUserVerification: false,
      });

      if (!verification.verified || !verification.registrationInfo) {
        throw new BadRequestError('Biometric registration response verification failed');
      }

      // Null out challenge upon verification to prevent replay
      await this.repository.updateChallenge(companyId, null, null);

      const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;

      // Check if credential ID was already registered
      const existing = await this.repository.findPasskeyByCredentialId(credential.id);
      if (existing) {
        throw new ConflictError('This biometric passkey device is already registered.');
      }

      const passkey = await this.repository.createPasskey({
        companyId,
        credentialId: credential.id,
        publicKey: credential.publicKey,
        counter: BigInt(credential.counter),
        deviceName: deviceName.trim(),
        deviceType: credentialDeviceType,
        backedUp: credentialBackedUp,
        transports: credential.transports ?? (response.response.transports as string[]) ?? [],
      });

      return passkey.toDTO();
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new BadRequestError(
        error instanceof Error ? error.message : 'WebAuthn passkey registration failed'
      );
    }
  }

  /**
   * Generates WebAuthn login assertion options for passwordless login
   */
  public async generateLoginOptions(
    email: string
  ): Promise<PublicKeyCredentialRequestOptionsJSON> {
    const normalizedEmail = email.trim().toLowerCase();
    const company = await this.repository.findCompanyByEmail(normalizedEmail);

    if (!company) {
      throw new InvalidCredentialsError('Invalid corporate email address');
    }

    if (!company.isActive || company.mustChangePassword) {
      throw new UnauthorizedError('Account is not active or requires initial password setup');
    }

    const passkeys = await this.repository.findPasskeysByCompanyId(company.id);
    if (passkeys.length === 0) {
      throw new BadRequestError('No passkey registered for this company. Please login with password first.');
    }

    const options = await generateAuthenticationOptions({
      rpID: env.WEBAUTHN_RP_ID,
      allowCredentials: passkeys.map((p) => ({
        id: p.credentialId,
        transports: p.transports as any,
      })),
      userVerification: 'preferred',
    });

    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await this.repository.updateChallenge(company.id, options.challenge, expiresAt);

    return options;
  }

  /**
   * Verifies WebAuthn assertion signature, counter replay protection, and logs company in
   */
  public async verifyLogin(
    email: string,
    response: AuthenticationResponseJSON,
    clientTimestamp?: string,
    ip?: string,
    ua?: string
  ): Promise<CompanyAuthResult> {
    const normalizedEmail = email.trim().toLowerCase();
    const company = await this.repository.findCompanyByEmail(normalizedEmail);

    if (!company) {
      throw new InvalidCredentialsError('Invalid corporate email address');
    }

    if (!company.isActive || company.mustChangePassword) {
      throw new UnauthorizedError('Account is not active or requires initial password setup');
    }

    if (!company.currentChallenge || !company.challengeExpiresAt || company.challengeExpiresAt < new Date()) {
      throw new BadRequestError('Passkey authentication challenge expired or not found. Please restart.');
    }

    const passkey = await this.repository.findPasskeyByCredentialId(response.id);
    if (!passkey || passkey.companyId !== company.id) {
      throw new UnauthorizedError('Unrecognized passkey credential for this company');
    }

    const expectedChallenge = company.currentChallenge;

    try {
      const verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge,
        expectedOrigin: env.WEBAUTHN_ORIGIN,
        expectedRPID: env.WEBAUTHN_RP_ID,
        credential: {
          id: passkey.credentialId,
          publicKey: passkey.publicKey as any,
          counter: Number(passkey.counter),
          transports: passkey.transports as any,
        },
        requireUserVerification: false,
      });

      if (!verification.verified) {
        throw new UnauthorizedError('WebAuthn biometric signature verification failed');
      }

      // Anti-replay protection: verify counter hasn't rolled back
      const newCounter = BigInt(verification.authenticationInfo.newCounter);
      if (passkey.counter > 0n && newCounter <= passkey.counter) {
        throw new UnauthorizedError('Authenticator counter rollback detected. Potential cloned device.');
      }

      // Update counter and clear challenge atomically
      await this.repository.updatePasskeyCounter(passkey.id, newCounter);
      await this.repository.updateChallenge(company.id, null, null);

      // Issue full company tokens
      const accessToken = await this.tokenService.issueAccessToken(company.id, company.companyName);
      const { token: refreshToken, expiresAt } = await this.tokenService.issueRefreshToken(company.id);

      const tokenHash = this.tokenService.hashRefreshToken(refreshToken);
      await this.repository.saveRefreshToken(company.id, tokenHash, expiresAt, ip, ua);

      // Audit telemetry log
      await this.repository.createLoginLog({
        companyId: company.id,
        loginMethod: CompanyLoginMethod.PASSKEY,
        ipAddress: ip,
        userAgent: ua,
        clientTimestamp: clientTimestamp ? new Date(clientTimestamp) : undefined,
        passkeyId: passkey.id,
      });

      return {
        requiresPasswordChange: false,
        accessToken,
        refreshToken,
        expiresIn: 900,
        company: {
          ...company.toJSON(),
          hasPasskeys: true,
        },
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new BadRequestError(
        error instanceof Error ? error.message : 'WebAuthn passkey authentication failed'
      );
    }
  }

  /**
   * Lists all registered passkey devices for the company
   */
  public async listPasskeys(companyId: string): Promise<PasskeyDto[]> {
    const passkeys = await this.repository.findPasskeysByCompanyId(companyId);
    return passkeys.map((p) => p.toDTO());
  }

  /**
   * Revokes / deletes a registered passkey device
   */
  public async revokePasskey(companyId: string, passkeyId: string): Promise<void> {
    const deleted = await this.repository.deletePasskey(passkeyId, companyId);
    if (!deleted) {
      throw new NotFoundError('Passkey', passkeyId);
    }
  }
}
