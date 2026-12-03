# Commercial Driver Mobile App API Suite - Navigation Hub & Master Architecture

This directory houses the comprehensive API specifications for the **HireD Driver Mobile App**.

## Feature guides

See [OpenAPI](../openapi.json) for the complete route inventory.

| Subdomain Guide | OpenAPI Tag | Focus Areas |
| :--- | :--- | :--- |
| [**Twilio SMS OTP & Session Authentication API**](./auth.md) | `Driver Mobile - Authentication` | Handles mobile driver authentication via international SMS OTP (powered by Twili... |
| [**KYC Onboarding & S3 Document Uploads API**](./kyc-onboarding.md) | `Driver Mobile - KYC Onboarding` | Directs the 5-step applicant onboarding funnel: residential address, operational territory selection,... |
| [**Profile, Banking Coordinates & Document Renewals API**](./profile-bank.md) | `Driver Mobile - Profile & Bank` | Provides authenticated drivers with profile inspection, residential address, IFSC and account number ... |
| [**Duty Status & Calendar Availability API**](./duty-availability.md) | `Driver Mobile - Duty & Availability` | Manages commercial driver on-duty/off-duty online toggle and scheduled calendar ... |
| [**Trip Execution, Selfies, Odometer & Handshake API**](./trips-execution.md) | `Driver Mobile - Trips & Execution` | Coordinates active trip assignments, departure/closure selfies, checklists, odometer readings, concerns, expenses, and Receiving Dock OTP handshakes. |
| [**Digital Wallet & Itemized Payout Ledger API**](./wallet-earnings.md) | `Driver Mobile - Wallet & Earnings` | Exposes real-time driver wallet balance, itemized transaction credits, and `/api/v1/driver/transactions` ledger. |
| [**Driver Notifications API**](./notifications.md) | `Driver Mobile - Notifications` | Driver notification inbox and read-state management (`/api/v1/driver/notifications/*`). |

For regional help, call `GET /api/v1/driver/support-contacts` with a driver bearer token. Pass an optional `regionId` UUID to look up the contacts for a specific region. See [OpenAPI](../openapi.json) for the response schema.

## Global Architectural Invariants

1. **Cryptographic OTP Handshakes:** Twilio Verify powers phone verification. For trip closure, the [trip execution guide](./trips-execution.md) explains when to send a six-digit OTP.
2. **Direct-to-S3 Pre-Signed Uploads:** Driver selfies and sensitive KYC documents never touch backend application memory; the API issues pre-signed S3 PUT URLs with strict content-length and MIME restrictions.
3. **Financial Decimal Precision:** All wallet credits, debits, and balance aggregates are tracked with strict fixed-point precision.
