# Commercial Driver Mobile App API Suite - Navigation Hub & Master Architecture

This directory houses the comprehensive API specifications for the **HireD Driver Mobile App**.

## Domain Architecture & Sub-Modules

| Subdomain Guide | Tag | Endpoints | Focus Areas |
| :--- | :--- | :--- | :--- |
| [**Twilio SMS OTP & Session Authentication API**](./auth.md) | `Driver Mobile - Authentication` | 10 | Handles mobile driver authentication via international SMS OTP (powered by Twili... |
| [**KYC Onboarding & S3 Document Uploads API**](./kyc-onboarding.md) | `Driver Mobile - KYC Onboarding` | 14 | Directs the 5-step applicant onboarding funnel: residential address, operational territory selection,... |
| [**Profile, Banking Coordinates & Document Renewals API**](./profile-bank.md) | `Driver Mobile - Profile & Bank` | 22 | Provides authenticated drivers with profile inspection, residential address, IFSC and account number ... |
| [**Duty Status & Calendar Availability API**](./duty-availability.md) | `Driver Mobile - Duty & Availability` | 5 | Manages commercial driver on-duty/off-duty online toggle and scheduled calendar ... |
| [**Trip Execution, Selfies & Receiving Dock Handshake API**](./trips-execution.md) | `Driver Mobile - Trips & Execution` | 14 | Coordinates active trip assignments, departure selfie upload & validation, in-tr... |
| [**Digital Wallet & Itemized Payout Ledger API**](./wallet-earnings.md) | `Driver Mobile - Wallet & Earnings` | 3 | Exposes real-time driver wallet balance, itemized transaction credits (trip fare... |

## Global Architectural Invariants

1. **Cryptographic OTP Handshakes:** Twilio Verify powers phone verification. Order completion requires a secret 6-digit Receiving Dock OTP validated against PostgreSQL hash invariants.
2. **Direct-to-S3 Pre-Signed Uploads:** Driver selfies and sensitive KYC documents never touch backend application memory; the API issues pre-signed S3 PUT URLs with strict content-length and MIME restrictions.
3. **Financial Decimal Precision:** All wallet credits, debits, and balance aggregates are tracked with strict fixed-point precision.
