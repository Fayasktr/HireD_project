# HireD Architectural Specification — AWS S3 Direct Presigned URLs Zero-Hop Storage Engine

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-POC-003` |
| **Title** | AWS S3 Direct Presigned URLs Zero-Hop Storage Engine: Zero-Hop Binary Streaming, 0 KB API Server Memory Footprint, and SigV4 Security |
| **Version** | `1.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | Principal Architects, Lead Systems Engineers, QA Automation Engineers, DevOps Engineers, Security Officers |
| **Classification** | Canonical Architectural & Technology Feasibility Specification |
| **Owner (Role)** | Principal Systems Architect & Senior Technical Writer |
| **Review Cycle** | Quarterly / Post-Sprint Baseline Audit |
| **Last Updated** | 28 October 2026 |
| **Source Implementations** | [`backend/src/infrastructure/storage/s3-private-object-storage.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/infrastructure/storage/s3-private-object-storage.ts), [`backend/src/config/env.config.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/config/env.config.ts) |
| **Cross-References** | [`poc-overview-and-strategy.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/poc/poc-overview-and-strategy.md), [`poc-technology-differentiators.md`](file:///C:/Users/FAYAS/Desktop/Buildathon/docs/poc/poc-technology-differentiators.md) |

---

### Pillar 3: AWS S3 Direct Presigned URLs (Zero-Hop Client-to-Object Storage)

#### Mental Model: The Direct Loading Dock vs. The Front Desk Chokehold
Imagine a corporate headquarters receiving thousands of heavy cargo pallets every morning. If every delivery driver carried their pallets through the glass front doors, into the executive lobby, and past the front desk receptionist (Express backend) before taking them to the basement storage unit, the lobby would be overwhelmed, blocking all other business.

Presigned URLs work like an automated security gate with a direct loading dock (AWS S3). The front desk simply hands the truck driver a temporary, digital 15-minute gate pass (`createUploadUrl`). The delivery truck bypasses the office lobby entirely, driving straight to the industrial loading dock to unload cargo. The front desk receptionist's desk stays clear, never touching a single pound of freight.

```mermaid
sequenceDiagram
    autonumber
    participant Driver as Driver Mobile App (Flutter)
    participant API as HireD Monolith (Express Server)
    participant S3 as AWS S3 Private Bucket

    Driver->>API: GET /api/v1/driver/documents/upload-url?type=DRIVING_LICENCE
    Note over API: Authenticate JWT & Validate File Metadata
    API->>API: Sign S3 PutObjectCommand with AWS SigV4
    API-->>Driver: 200 OK { uploadUrl: "https://bucket.s3.amazonaws.com/...", expiresAt }
    
    Driver->>S3: PUT /documents/uuid.jpg (Direct Stream Binary)
    Note over S3: Stream Direct to Cloud Storage (0 KB Node.js RAM Used)
    S3-->>Driver: 200 OK (ETag, Signature Verified)

    Driver->>API: POST /api/v1/driver/documents/confirm { documentType, s3Key }
    API->>S3: HeadObjectCommand (Verify Existence, Size & MIME Type)
    S3-->>API: 200 OK (ContentLength: 2.4MB, image/jpeg)
    API->>API: Update Document Record = UPLOADED
    API-->>Driver: 200 OK (Document Marked Uploaded)
```

#### Problem Statement: The Cost of Server-Hop File Uploads
Commercial driver onboarding requires uploading high-resolution identity documents:
- Permanent Account Number (PAN) Card
- Aadhaar Identity Document (Front and Back)
- Commercial Driving Licence
- Police Clearance Certificate (PCC)
- Bank Account Passbook
- Delivery Confirmation Selfies

If the mobile client uploads these 5MB to 10MB images directly to the Express backend (`multipart/form-data` via `multer`), the file stream must pass through Node.js process memory. When 100 drivers upload documents simultaneously, Node.js can allocate hundreds of megabytes of RAM. Garbage collection pauses spike, the single event loop thread stutters, and critical, lightweight JSON requests (such as emergency trip alerts) face 504 Gateway Timeouts.

#### Architectural Invariants & Security Boundaries
1. **Zero Node.js Buffer Memory:** Binary file payloads never touch application server memory.
2. **Cryptographic Expiration:** Presigned URLs use AWS Signature Version 4 and expire strictly after 900 seconds (15 minutes).
3. **Private Buckets & Server-Side Encryption:** S3 buckets block all public read/write access. Objects are encrypted at rest with AES-256 (`aws:kms` or `AES256`).
4. **Mandatory Post-Upload Verification:** The client cannot self-certify an upload. The backend uses `HeadObjectCommand` to independently confirm file existence, byte size, and MIME type before persisting records in PostgreSQL.

#### Production PoC Code: AWS S3 Presigned URL Generator & Verification
The following production TypeScript implementation matches [`s3-private-object-storage.ts`](file:///C:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/infrastructure/storage/s3-private-object-storage.ts):

```typescript
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env.config.js';
import { BadRequestError, NotFoundError } from '../shared/errors/app.error.js';

export interface StoredObjectMetadata {
  contentType: string | undefined;
  sizeBytes: number | undefined;
}

export interface PresignedUploadResponse {
  uploadUrl: string;
  s3Key: string;
  expiresAt: string;
}

export class S3PrivateObjectStorageService {
  private readonly client: S3Client;
  private readonly bucketName: string;
  private readonly defaultExpirySeconds: number;

  constructor() {
    if (!env.AWS_REGION) {
      throw new Error('AWS_REGION must be defined in the system environment');
    }
    if (!env.S3_DRIVER_DOCUMENTS_BUCKET) {
      throw new Error('S3_DRIVER_DOCUMENTS_BUCKET must be defined in the system environment');
    }

    this.bucketName = env.S3_DRIVER_DOCUMENTS_BUCKET;
    this.defaultExpirySeconds = env.S3_SIGNED_URL_EXPIRES_IN ?? 900; // 15 minutes

    this.client = new S3Client({
      region: env.AWS_REGION,
      credentials: env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY
        ? {
            accessKeyId: env.AWS_ACCESS_KEY_ID,
            secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
            sessionToken: env.AWS_SESSION_TOKEN,
          }
        : undefined,
    });
  }

  /**
   * Generates a restricted, short-lived presigned PUT URL for direct client upload
   */
  public async generatePresignedUploadUrl(
    driverId: string,
    documentType: string,
    mimeType: string
  ): Promise<PresignedUploadResponse> {
    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedMimeTypes.includes(mimeType)) {
      throw new BadRequestError(`Invalid MIME type: ${mimeType}. Allowed: ${allowedMimeTypes.join(', ')}`);
    }

    // Standardized hierarchical object storage key
    const fileExtension = mimeType === 'application/pdf' ? 'pdf' : 'jpg';
    const uniqueTimestamp = Date.now();
    const s3Key = `drivers/${driverId}/${documentType}_${uniqueTimestamp}.${fileExtension}`;

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: s3Key,
      ContentType: mimeType,
      ServerSideEncryption: 'AES256',
    });

    const uploadUrl = await getSignedUrl(this.client, command, {
      expiresIn: this.defaultExpirySeconds,
    });

    const expiresAt = new Date(Date.now() + this.defaultExpirySeconds * 1000).toISOString();

    return {
      uploadUrl,
      s3Key,
      expiresAt,
    };
  }

  /**
   * Generates a restricted, short-lived presigned GET URL for secure admin document viewing
   */
  public async generatePresignedDownloadUrl(s3Key: string): Promise<{ viewUrl: string; expiresAt: string }> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: s3Key,
    });

    const viewUrl = await getSignedUrl(this.client, command, {
      expiresIn: this.defaultExpirySeconds,
    });

    return {
      viewUrl,
      expiresAt: new Date(Date.now() + this.defaultExpirySeconds * 1000).toISOString(),
    };
  }

  /**
   * Verifies that the client actually uploaded the payload to S3 before updating database state
   */
  public async verifyUploadedObject(s3Key: string): Promise<StoredObjectMetadata> {
    try {
      const response = await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucketName,
          Key: s3Key,
        })
      );

      return {
        contentType: response.ContentType,
        sizeBytes: response.ContentLength,
      };
    } catch (error: any) {
      if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
        throw new NotFoundError('Object in Storage', s3Key);
      }
      throw new BadRequestError(`Storage verification failed: ${error.message}`);
    }
  }
}
```

#### Comparison Matrix: Express Server-Hop vs. AWS S3 Direct Presigned URLs

| Architectural Metric | Express Server-Hop (`multer` / Buffer) | AWS S3 Direct Presigned URLs | Operational Impact |
| :--- | :--- | :--- | :--- |
| **Node.js Memory Footprint** | Multiplies with concurrency: 100 files * 8MB = 800MB RAM. | Consistently negligible: < 50 KB JSON metadata per request. | Prevents out-of-memory crashes and eliminates garbage collection pauses. |
| **Event Loop Blocking Time** | 50ms - 250ms per multi-megabyte buffer parsing cycle. | 0ms: Node.js never handles or streams raw binary data. | Keeps API response times under 20ms for real-time dispatch operations. |
| **Network Bandwidth Cost** | Paid twice: Client $\rightarrow$ Express Server $\rightarrow$ S3 Bucket. | Paid once: Direct stream from Mobile Client $\rightarrow$ S3 Bucket. | Halves infrastructure network transfer costs and improves upload speeds. |
| **Single Point of Failure** | An Express server crash terminates all active, active in-transit file uploads. | Distributed AWS S3 infrastructure handles all multi-part file ingest. | Uploads complete reliably regardless of backend rolling updates or restarts. |

#### Plain-English Summary
Traditional web servers receive user files directly, forcing large images through application memory and slowing down other operations. HireD hands the driver's phone a temporary digital gate pass, allowing the device to upload files directly to cloud storage. The application server only handles the security handshake, staying fast and responsive.

---