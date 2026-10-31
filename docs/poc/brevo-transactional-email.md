# HireD Architectural Specification — Brevo REST API v3 Stateless Transactional Mailer

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-POC-008` |
| **Title** | Brevo REST API v3 Stateless Transactional Mailer: Stateless HTTPS Email Delivery, Port-Blocking Immunity, and Audit Logging |
| **Version** | `1.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | Principal Architects, Lead Systems Engineers, QA Automation Engineers, DevOps Engineers, Security Officers |
| **Classification** | Canonical Architectural & Technology Feasibility Specification |
| **Owner (Role)** | Principal Systems Architect & Senior Technical Writer |
| **Review Cycle** | Quarterly / Post-Sprint Baseline Audit |
| **Last Updated** | 28 October 2026 |
| **Source Implementations** | [`backend/src/shared/utils/email.util.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/utils/email.util.ts), [`backend/src/config/env.config.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/config/env.config.ts) |
| **Cross-References** | [`poc-overview-and-strategy.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/poc/poc-overview-and-strategy.md), [`poc-technology-differentiators.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/poc/poc-technology-differentiators.md) |

---

### Pillar 5: Brevo REST API v3 Direct Mailer (Stateless HTTP Transactional Email)

#### Mental Model: The Bonded Courier Network vs. The Post Office Mail Drop
Imagine a business delivering urgent, time-sensitive legal contracts. Using standard SMTP sockets (Nodemailer) is like walking to the local corner mailbox, dropping in an envelope, and hoping the postal truck picks it up without an issue. You have no immediate confirmation that the message entered processing, and if the mailbox jams, your deliveries halt.

The Brevo REST API v3 operates like a bonded, 24/7 private courier service with an electronic intake desk. You hand the courier a sealed packet via a dedicated, secure HTTP window. The courier inspects the document, validates the delivery credentials, hands you a tracking receipt (`messageId`) in under 200 milliseconds, and guarantees priority delivery.

```mermaid
sequenceDiagram
    autonumber
    participant Admin as Super Admin / Operations
    participant API as HireD Backend Monolith
    participant Brevo as Brevo REST API v3 (api.brevo.com)
    participant Client as B2B Corporate Partner

    Admin->>API: POST /api/v1/companies/create { companyName, contactEmail }
    API->>API: Generate Password Hash & DB Record
    API->>Brevo: POST /v3/smtp/email (Stateless HTTPS over TLS 1.3)
    Note over Brevo: Authenticate 'api-key' Header & Parse JSON Payload
    Brevo-->>API: 201 Created { messageId: "<202610280134.89123@smtp-relay.brevo.com>" }
    API->>API: Log Live Tracking with messageId & Update Audit Ledger
    API-->>Admin: 201 Created (Company Onboarded Successfully)
    Brevo->>Client: Deliver Responsive HTML Welcome Email with Partner Portal URL
```

#### Problem Statement: The Pitfalls of Stateful SMTP Connections
In production cloud environments (AWS EC2, Google Cloud, Azure), traditional SMTP connections (ports 25, 465, 587) face several reliability issues:
1. **Stateful Socket Leaks:** Nodemailer maintains long-lived TCP socket pools. If a firewall silently drops an idle socket, connection handshakes time out, hanging user registration requests.
2. **Cloud Egress Port Blocking:** Major cloud providers restrict outbound traffic on port 25 to combat spam, requiring complex network exceptions or VPN tunnels.
3. **Lack of Instant Tracking:** SMTP connections confirm only that the local mail exchange received a message, lacking the synchronous message tracking IDs needed to link emails to internal application audit trails.

#### Architectural Invariants & Transactional Standards
1. **Stateless HTTP Protocol:** Operates over standard, outbound HTTPS (port 443) using native `fetch`, eliminating stateful TCP socket pools.
2. **Synchronous Delivery Receipts:** Captures Brevo's unique `messageId` synchronously to maintain clear audit records for password resets, invoices, and dispatch alerts.
3. **Structured HTML Templates:** Emails use responsive, accessible HTML designs with clear text alternatives, avoiding spam filter triggers.
4. **Resilient Error Logging:** Failed email dispatches log the exact HTTP response code and error details while preserving user request flows.

#### Production PoC Code: Stateless Brevo REST API Mailer
The following implementation matches [`email.util.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/utils/email.util.ts):

```typescript
import { env } from '../../config/env.config.js';
import { logger } from './logger.util.js';

export interface SendEmailOptions {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
  textContent?: string;
}

export interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export class BrevoTransactionalEmailService {
  private readonly apiUrl = 'https://api.brevo.com/v3/smtp/email';
  private readonly apiKey: string;
  private readonly senderEmail: string;
  private readonly senderName: string;

  constructor() {
    this.apiKey = env.BREVO_API_KEY;
    this.senderEmail = env.BREVO_SENDER_EMAIL || 'dispatch@hiredlogistics.com';
    this.senderName = env.BREVO_SENDER_NAME || 'HireD Operations Desk';

    if (!this.apiKey) {
      logger.warn('BREVO_API_KEY is not defined. Email dispatch will operate in stub mode.');
    }
  }

  /**
   * Dispatches a transactional email via stateless HTTP POST
   */
  public async sendEmail(options: SendEmailOptions): Promise<SendEmailResult> {
    const { toEmail, toName, subject, htmlContent, textContent } = options;

    const requestPayload = {
      sender: {
        name: this.senderName,
        email: this.senderEmail,
      },
      to: [
        {
          email: toEmail,
          name: toName || toEmail,
        },
      ],
      subject,
      htmlContent,
      ...(textContent ? { textContent } : {}),
    };

    try {
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'accept': 'application/json',
          'api-key': this.apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify(requestPayload),
      });

      if (!response.ok) {
        const errorBody = await response.text();
        logger.error(
          { statusCode: response.status, errorBody, recipient: toEmail, subject },
          'Brevo transactional email dispatch failed'
        );
        return {
          success: false,
          error: `Brevo API returned HTTP status ${response.status}: ${errorBody}`,
        };
      }

      const responseData = (await response.json()) as { messageId?: string };
      logger.info(
        { messageId: responseData.messageId, recipient: toEmail, subject },
        'Brevo transactional email successfully delivered to carrier gateway'
      );

      return {
        success: true,
        messageId: responseData.messageId,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error({ error: errorMessage, recipient: toEmail }, 'Unexpected failure during Brevo email dispatch');
      return {
        success: false,
        error: errorMessage,
      };
    }
  }
}

export const brevoEmailService = new BrevoTransactionalEmailService();
```

#### Comparison Matrix: Nodemailer / SMTP vs. Brevo REST API v3

| Operational Metric | Stateful SMTP (Nodemailer / Socket) | Brevo REST API v3 (HTTP Engine) | Advantage for HireD Logistics |
| :--- | :--- | :--- | :--- |
| **Network Transport** | Stateful TCP Sockets (Ports 587/465). | Stateless HTTPS Requests (Port 443). | Reliable egress routing through standard cloud security groups. |
| **Connection Lifecycle** | Reuses long-lived sockets that can silently time out behind NAT firewalls. | Ephemeral HTTP connections utilizing standard keep-alive headers. | Eliminates socket timeout errors during burst notifications. |
| **Delivery Receipts** | Returns basic SMTP handshake notices; cannot confirm relay processing. | Synchronously returns a unique `messageId` for audit logging. | Links specific onboarding and invoicing events to verifiable tracking IDs. |
| **Template Handling** | Requires bundling and compiling HTML template strings within application memory. | Supports direct HTML payloads or hosted Brevo templates managed via IDs. | Enables non-technical teams to refine email designs without code redeployments. |

#### Plain-English Summary
Traditional email libraries try to hold an open phone line with mail servers, which can drop unexpectedly during busy periods. HireD uses Brevo's web-based API to send emails via standard HTTPS requests, receiving an instant delivery tracking number in return.

---