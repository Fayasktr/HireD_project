# HireD — Driver Onboarding, 1-Click KYC Verification & 4-Step Journey Stepper

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD Driver Onboarding, 1-Click KYC Verification & 4-Step Journey Stepper |
| **Deliverable ID** | Master Deliverable 05-C5 (Driver Workforce & Field Mobility Series) |
| **Document Version** | 2.5.0 (Production-Grade Release Baseline) |
| **System Classification** | Commercial Driver Lifecycle, S3 Presigned KYC Ingestion & Field Execution Stepper |
| **Target Audience** | Mobile Engineers (Flutter), Operations Dispatchers, Backend Engineers, Compliance Leads |
| **Primary Code Models** | [`Driver`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L81), [`DriverDocument`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L165), [`DriverBankAccount`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L114), [`TripExecution`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L235), [`TripExpense`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L379) |
| **Primary Modules** | [`driver-auth`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-auth), [`driver-onboarding`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-onboarding), [`admin-drivers`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-drivers), [`driver-trips`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-trips) |
| **Status** | Approved & Implemented in Production |
| **Last Updated** | October 2026 |

---

## 1. Executive Overview & The "Certified Flight Crew" Mental Model

### 1.1 Commercial Workforce Certification
In the commercial logistics sector, assigning an unvetted or unlicensed driver to operate an industrial transport vehicle (e.g. 16-wheel BharatBenz or Tata Ace) presents catastrophic safety and regulatory liability.

HireD enforces a strict zero-trust onboarding process:
1. **Zero-Paper Direct S3 Uploads:** Drivers upload high-resolution photographic proof of their 5 mandatory KYC documents directly to private AWS S3 buckets using short-lived (15-minute) presigned URLs.
2. **1-Click Operations Verification:** Operations dispatchers review the uploaded documents, verify details against national transport databases, and activate the driver with a single click.
3. **Mandatory Dispatch & The 4-Step Stepper:** Once a driver toggles duty status to **Online**, they enter the dispatch queue. Trip assignments are mandatory to eliminate selective cherry-picking. Every trip is executed through an auditable 4-step mobile stepper.

> **Real-World Analogy: The Certified Commercial Flight Crew**  
> Before a commercial pilot takes the controls of a cargo aircraft, civil aviation authorities verify their Commercial Pilot License (CPL), medical clearance, and background history.  
> On flight day, the pilot clocks on duty, conducts a mandatory pre-flight walkaround photo inspection (Step 1: Start Selfie), requests air traffic clearance (Step 2: Slide-to-Start), monitors in-flight navigation and fuel expenses (Step 3: In-Transit Tracking), and hands over cargo manifests to the receiving airfield marshals (Step 4: Destination Drop OTP).

---

## 2. Operational Sequence: Registration, S3 Presigned Upload & 1-Click Verification

The onboarding lifecycle decouples file transport from backend application processing by utilizing **AWS S3 Presigned Upload URLs**:

```mermaid
sequenceDiagram
    autonumber
    actor Driver as Commercial Driver (Rajesh)
    participant App as Driver Mobile App (Flutter)
    participant Ingress as Ingress Router & Auth Guard
    participant OnboardingSvc as Driver Onboarding Service
    participant S3 as AWS S3 Private Storage Bucket
    participant DB as PostgreSQL 15 (drivers & driver_documents)
    actor Admin as Operations Dispatcher (Anita)
    participant AdminDesk as Admin Command Center (React)

    Driver->>App: Enters phone number & 4-digit security PIN
    App->>Ingress: POST /api/v1/driver/auth/register { phone, fullName, pin }
    Ingress->>OnboardingSvc: registerDriver()
    OnboardingSvc->>DB: INSERT INTO users, drivers (status: 'PENDING_ONBOARDING')
    DB-->>OnboardingSvc: Driver record created with unique driverCode ("DRV-8492")
    OnboardingSvc-->>App: 201 Created { driverId, token }

    Note over Driver,S3: Direct S3 Presigned Upload of 5 Mandatory KYC Documents
    loop For each KYC Document (DL, Aadhaar, PAN, PCC, Passbook)
        Driver->>App: Captures high-res camera photo of document
        App->>Ingress: POST /api/v1/driver/kyc/presigned-url { documentType: "DRIVING_LICENCE", side: "FRONT" }
        Ingress->>OnboardingSvc: generatePresignedUploadUrl()
        OnboardingSvc->>S3: getSignedUrl('putObject', { Bucket: 'hired-kyc-vault', Key: objectKey, Expires: 900 })
        S3-->>OnboardingSvc: Return secure presigned URL (15 min expiry)
        OnboardingSvc-->>App: { uploadUrl, objectKey }

        App->>S3: PUT binary image stream directly to uploadUrl
        S3-->>App: 200 OK (ETag header verified)

        App->>Ingress: POST /api/v1/driver/kyc/confirm { documentType: "DRIVING_LICENCE", objectKey }
        Ingress->>OnboardingSvc: confirmDocumentUpload()
        OnboardingSvc->>DB: INSERT INTO driver_documents (driver_id, document_type, object_key, status: 'PENDING_REVIEW')
    end

    App->>Ingress: POST /api/v1/driver/kyc/submit-for-review
    Ingress->>DB: UPDATE drivers SET status = 'PENDING_REVIEW' WHERE id = $driverId
    DB-->>App: Status updated to PENDING_REVIEW

    Note over Admin,AdminDesk: 1-Click Operations Verification & Activation
    Admin->>AdminDesk: Navigates to /admin/drivers/pending-kyc
    AdminDesk->>Ingress: GET /api/v1/admin/drivers/:id/kyc-dossier
    Ingress->>DB: Fetch driver documents & presigned read URLs from S3
    DB-->>AdminDesk: Display document scans side-by-side
    
    Admin->>AdminDesk: Clicks "Verify & Activate Driver" (1-Click Action)
    AdminDesk->>Ingress: PATCH /api/v1/admin/drivers/:id/status { status: "ACTIVE" }
    Ingress->>DB: UPDATE drivers SET status = 'ACTIVE' WHERE id = $driverId
    DB-->>AdminDesk: Confirm driver activated
    
    AdminDesk-)App: Push Notification: "Congratulations! Your profile is verified and active."
```

---

## 3. State Machine Diagram: Driver Lifecycle & Duty States

A commercial driver transitions through distinct onboarding states, followed by operational duty toggles:

```mermaid
stateDiagram-v2
    [*] --> PENDING_ONBOARDING: Initial Phone & PIN Registration

    PENDING_ONBOARDING --> PENDING_REVIEW: All 5 KYC Documents Uploaded to S3
    
    PENDING_REVIEW --> ACTIVE: 1-Click Admin Verification Approved
    PENDING_REVIEW --> PENDING_ONBOARDING: Documents Rejected (Remediation Notes Sent)

    ACTIVE --> SUSPENDED: Administrative Hold (Traffic Violation / Expired DL)
    SUSPENDED --> ACTIVE: Compliance Audit Cleared

    state "Active Driver Duty Sub-Machine" as DutyMachine {
        [*] --> OFFLINE: Initial State upon Activation
        OFFLINE --> ONLINE: Driver Toggles Duty "Online" (isOnline = true)
        ONLINE --> OFFLINE: Driver Toggles Duty "Offline" (isOnline = false)
        ONLINE --> ON_TRIP: Mandatory Dispatch Assignment Dispatched
        ON_TRIP --> ONLINE: Trip Completed (OTP Handshake release)
    }

    ACTIVE --> [*]: Account Termination
```

---

## 4. The 4-Step Trip Execution Stepper

Every assigned commercial freight trip is executed via a standardized **4-Step Execution Stepper** in the mobile app, providing non-repudiation and real-time live vehicle tracking:

```mermaid
flowchart TD
    ASSIGNED["Trip Status: ASSIGNED<br/>Driver navigates to pickup industrial bay"] --> STEP1

    subgraph STEP1_BOX["Step 1: Arrival & Start Selfie Upload"]
        STEP1["Arrival at Pickup Warehouse<br/>• Mobile app verifies pickup GPS geofence (< 200m)<br/>• Driver takes front-camera departure selfie<br/>• POST /api/v1/driver/trips/:id/start-selfie"]
    end

    STEP1_BOX --> STEP2_BOX

    subgraph STEP2_BOX["Step 2: Slide-to-Start Trip Execution"]
        STEP2["Slide-to-Start Action<br/>• Driver slides confirmed toggle<br/>• POST /api/v1/driver/trips/:id/start<br/>• PostgreSQL transitions trip status to ONGOING<br/>• Scheduled ETA countdown begins"]
    end

    STEP2_BOX --> STEP3_BOX

    subgraph STEP3_BOX["Step 3: In-Transit Execution, Tracking & Expenses"]
        STEP3["In-Transit Highway Transit<br/>• Background GPS streaming (live vehicle tracking)<br/>• Driver logs highway roadside expenses:<br/>  - Fuel diesel top-up + photo receipt<br/>  - Fastag toll charges<br/>  - Overnight truck parking<br/>• Roadside breakdown concern alerts"]
    end

    STEP3_BOX --> STEP4_BOX

    subgraph STEP4_BOX["Step 4: Arrival & Secret 6-Digit Drop OTP Handshake"]
        STEP4["Destination Dock Handover<br/>• Driver reaches recipient warehouse dock<br/>• Driver requests secret 6-digit PIN from dock supervisor<br/>• Driver inputs PIN: POST /api/v1/driver/trips/:id/complete<br/>• Atomic settlement releases 85% credit to driver wallet"]
    end

    STEP4_BOX --> CLOSED["Trip Status: CLOSED<br/>Driver returns to Online Duty Queue"]

    classDef step fill:#1F2937,stroke:#6F2794,stroke-width:2px,color:#F9FAFB;
    classDef finish fill:#10B981,stroke:#047857,stroke-width:2px,color:#FFFFFF;

    class STEP1,STEP2,STEP3,STEP4 step;
    class CLOSED finish;
```

---

## 5. Concrete REST Payloads for Driver Lifecycle

### 5.1 Request Presigned KYC Upload URL (`POST /api/v1/driver/kyc/presigned-url`)
```json
{
  "documentType": "DRIVING_LICENCE",
  "side": "FRONT",
  "mimeType": "image/jpeg"
}
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "uploadUrl": "https://hired-kyc-vault.s3.ap-south-1.amazonaws.com/kyc/drv_8492/dl_front_1761667200.jpg?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20261028%2Fap-south-1%2Fs3%2Faws4_request&X-Amz-Date=20261028T100000Z&X-Amz-Expires=900&X-Amz-SignedHeaders=host&X-Amz-Signature=example_sig",
    "objectKey": "kyc/drv_8492/dl_front_1761667200.jpg"
  }
}
```

### 5.2 Operations 1-Click Verification (`PATCH /api/v1/admin/drivers/:id/status`)
```json
{
  "status": "ACTIVE",
  "verificationNotes": "All 5 documents verified against Sarathi Parivahan database. Clean record."
}
```

### 5.3 Stepper Step 3: Roadside Expense Claim (`POST /api/v1/driver/expenses`)
```json
{
  "tripId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
  "type": "FUEL",
  "amount": "1250.00",
  "description": "Diesel 13.8 Litres at Shell Bommasandra station",
  "receiptObjectKey": "receipts/trp_8491/diesel_pump_1250.jpg"
}
```

---

*Part of the HireD Master Technical Architecture Specification Series.*
