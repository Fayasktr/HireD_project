# HireD Platform: Operational User Guide & Field Manual

This guide provides operational workflows and step-by-step action instructions for the three primary roles in the HireD ecosystem: Dispatchers (Admin Operations Panel), Corporate Fleet Managers (B2B Partner Portal), and Commercial Drivers (Driver Mobile App).

---

## 1. System Overview & The Three Operational Roles

HireD coordinates commercial freight operations by connecting vehicle assets, certified driver labor, and central operations dispatch:

```text
+-----------------------------------------------------------------------------------+
|                              HIRED LOGISTICS PLATFORM                             |
+----------------------------+-----------------------------+------------------------+
| 👤 Dispatcher              | 👤 Corporate Fleet Manager  | 👤 Commercial Driver   |
| (Central Operations Admin) | (B2B Client Partner)        | (Professional Driver)  |
| Web Portal (React 19)      | Web Portal (React 18)       | Mobile App (Flutter)   |
|                            |                             |                        |
| • Phone & Portal Order Desk| • Registers Fleet Vehicles  | • KYC Document Upload  |
| • Driver KYC Verification  | • Books On-Demand Drivers   | • Duty Toggle (Online) |
| • Live Fleet Monitoring    | • Live Trip Tracking & ETA  | • Trip Selfie & Start  |
| • Incident Concern Desk    | • Retrieves Drop OTP PIN    | • Expense Logging      |
| • Two-Person Invoicing     | • Invoices & Excel Export   | • Drop OTP Close       |
|                            |                             | • Instant Wallet View  |
+----------------------------+-----------------------------+------------------------+
```

### Core Operating Ground Truths

1. **Asset-Light Operating Model**: Corporate partners (like Apex Retail) own and maintain commercial freight vehicles (Tata Ace, Eicher, BharatBenz). Commercial drivers connect to HireD as vetted, certified professional labor for hire. Central dispatch matches on-duty drivers to designated company vehicles based on license vehicle classes (`LMV-TR`, `Medium Freight`, `Heavy HGV`).
2. **Two-Person Billing Verification (Rule INV-4)**: The administrator who drafts a monthly corporate billing statement cannot approve or verify it. An independent secondary administrator must audit line items, toll receipts, and delivery tags before sign-off.
3. **Destination Drop OTP Handshake**: Handover at the receiving dock requires a numeric OTP code displayed on the B2B portal. The driver enters this code on the mobile app upon arrival to close the trip and trigger wallet settlement.
4. **Exact Decimal Accounting**: All fare computations, commission splits, and payouts use PostgreSQL `DECIMAL(12, 2)` to prevent floating-point rounding drift.

---

## 2. Dispatcher Field Guide (Admin Operations Panel)

**Actor**: Operations Dispatcher (Anita)  
**Interface**: Admin Operations Panel (`http://localhost:5173` or production host)

---

### Action Card 1: Session Management & Inactivity Warning
- **Screen**: Header navigation / Session Banner
- **What You See**: When logged in, your session persists across page refreshes. If idle with 120 seconds of session token lifetime remaining, an amber banner appears: *"Your session will expire in 120 seconds. Click to extend."*
- **What You Do**: Click **"Extend Session"** before the countdown reaches zero.
- **What Happens Next**: The session token rotates silently in the background, resetting your timer without interrupting your current screen. If expired, you are safely redirected to the login screen with your previous URL saved.
- **Common Pitfall & Recovery**: If you close your browser tab, opening it again restores your session automatically via secure refresh token cookies.

---

### Action Card 2: Driver KYC Verification Desk
- **Screen**: `/drivers/onboarding`
- **What You See**: A table of drivers in `PENDING_REVIEW` status. Clicking a driver row opens a side drawer displaying their submitted profile, license number, and uploaded documents (Driving License, Aadhaar, PAN, Police Verification Certificate, Bank Passbook).
- **What You Do**:
  1. Inspect each document thumbnail. Click to open full-resolution previews.
  2. Verify that the license number, validity dates, and name match the submitted forms.
  3. If all documents are valid, click **"Approve Driver"**.
  4. If any document is illegible, expired, or invalid, click **"Reject Document"**, select the specific document, enter an actionable reason (e.g., *"Driving License image is blurry; please re-upload front and back"*), and confirm.
- **What Happens Next**:
  - **Approval**: Driver status transitions to `ACTIVE`. The driver receives an SMS notification and can now toggle duty `ONLINE`.
  - **Rejection**: Driver status moves to `REJECTED`. The specific document is flagged in the driver's mobile app with the rejection reason for re-upload.

---

### Action Card 3: Manual Phone & Walk-In Order Intake
- **Screen**: `/orders` -> Click **"Log Manual Order"**
- **What You See**: A modal form with corporate partner selection, pickup location, drop location, vehicle category, contact person, phone number, and scheduled departure time.
- **What You Do**:
  1. Select the B2B client company from the dropdown.
  2. Enter the pickup address, destination address, and cargo notes.
  3. Select the required vehicle class (e.g., `LMV-TR` for Tata Ace).
  4. Enter the negotiated **Trip Amount (₹)**. The system dynamically displays the commission breakdown (e.g., 85% Driver / 15% Platform).
  5. Click **"Create Order"**.
- **What Happens Next**: The order is created in status `ACCEPTED`, automatically generates a new Trip in status `UNASSIGNED`, and registers the secret Drop OTP code on the order.

---

### Action Card 4: Driver Assignment & Dispatch
- **Screen**: `/orders` or `/trips`
- **What You See**: A list of unassigned trips. Clicking **"Assign Driver"** on an unassigned trip opens the active driver roster.
- **What You Do**:
  1. Filter the driver list by status (`ONLINE`), vehicle capability class matching the trip requirement, and operating district.
  2. Select the available driver and click **"Confirm Assignment"**.
- **What Happens Next**: The trip status transitions from `UNASSIGNED` to `ASSIGNED`. The assignment instantly appears on the driver's mobile app without requiring an acceptance step.

---

### Action Card 5: Live Fleet Monitoring & Road Concern Desk
- **Screen**: `/telemetry` & `/telemetry/concerns`
- **What You See**: An interactive map showing active in-transit vehicles with current speed, last GPS ping timestamp, and driver contact details. The Concerns Desk tab displays active road incidents reported by drivers (e.g., flat tire, vehicle breakdown, route roadblock).
- **What You Do**:
  1. When an alert arrives, open the concern details to view the driver's reported issue and GPS coordinates.
  2. Call the driver using the direct dial link to verify physical safety.
  3. If the vehicle is immobilized, click **"Replace Vehicle"** to swap the company fleet vehicle or click **"Reassign Driver"** to assign an available relief driver to continue the trip under the existing Order OTP.
  4. Once resolved, mark the concern as `RESOLVED` with resolution notes.
- **What Happens Next**: The incident timeline is saved to the audit log, and status updates sync across both the Admin Panel and B2B Portal.

---

### Action Card 6: Monthly Billing & Two-Person Verification (Rule INV-4)
- **Screen**: `/invoices`
- **What You See**: A list of corporate partner billing statements organized by calendar month, with statuses `DRAFT`, `PENDING_VERIFICATION`, `VERIFIED`, and `PAID`.
- **What You Do**:
  1. **Drafting (Admin 1)**: Select the client company and billing month, then click **"Generate Monthly Statement"**. Review the aggregated closed trips, toll charges, and net payable. Click **"Submit for Verification"**. The statement moves to `PENDING_VERIFICATION` with your Admin ID recorded as creator.
  2. **Verifying (Admin 2)**: A second, distinct administrator logs in, opens the statement, audits the itemized trip list and attached proof-of-delivery receipts, and clicks **"Verify & Publish"**.
- **What Happens Next**: The system validates that `creator_admin_id != verifier_admin_id`. Once verified, the statement transitions to `VERIFIED` and is automatically published to the B2B portal where the client can download PDF and Excel summaries.
- **Common Pitfall**: If Admin 1 attempts to click verify on their own statement, the system rejects the action with a `403 Forbidden` error per Rule INV-4 dual-control policy.

---

## 3. Corporate Fleet Manager Field Guide (B2B Partner Portal)

**Actor**: Fleet Logistics Manager (Vikram)  
**Interface**: B2B Partner Portal (`http://localhost:5174` or corporate portal URL)

---

### Action Card 1: Portal Login & WebAuthn Passkeys
- **Screen**: `/login`
- **What You See**: Sign-in form with Corporate Email, Password, and a **"Sign in with Biometrics / Passkey"** button.
- **What You Do**:
  - Standard login: Enter your email and password.
  - Passkey login: Click "Sign in with Biometrics", then touch your laptop fingerprint reader or use Windows Hello / FaceID.
- **What Happens Next**: You are authenticated into your company's dedicated dashboard with tenant data strictly isolated to your organization.

---

### Action Card 2: Registering Fleet Commercial Vehicles
- **Screen**: `/fleet`
- **What You See**: A directory of your company's registered commercial vehicles (registration number, vehicle make/model, payload category, status).
- **What You Do**:
  1. Click **"Add Fleet Vehicle"**.
  2. Enter the Registration Number (e.g., `KA-01-AB-1234`), Make & Model (e.g., `Tata Ace Gold`), and Category (`LMV-TR`, `Medium Freight`, `Heavy HGV`).
  3. Enter the vehicle RC validity and insurance expiration dates.
  4. Click **"Save Vehicle"**.
- **What Happens Next**: The vehicle is registered to your company fleet. When booking drivers, you can select this vehicle from your active fleet.

---

### Action Card 3: Booking an On-Demand Driver
- **Screen**: `/book-driver`
- **What You See**: A trip request form.
- **What You Do**:
  1. Select the designated company fleet vehicle from your fleet dropdown.
  2. Enter the Pickup Address, Destination Address, and scheduled departure date/time.
  3. Enter the Receiving Dock Contact Person name and phone number.
  4. Review the estimated fare and click **"Submit Booking Request"**.
- **What Happens Next**: The booking is submitted to HireD central dispatch in status `RECEIVED`. Once dispatch assigns a certified driver, the status updates to `ASSIGNED` with driver details and photo displayed.

---

### Action Card 4: Live Trip Tracking & Drop OTP Retrieval
- **Screen**: `/active-trips`
- **What You See**: Active in-transit trips with live route progress, driver contact number, and a highlighted **"Delivery Handshake PIN (Drop OTP)"** box.
- **What You Do**:
  1. Monitor delivery progress via the live map.
  2. Locate the 4-digit / 6-digit numeric **Drop OTP** on the trip card.
  3. Provide this OTP to your receiving dock supervisor at the destination warehouse.
- **What Happens Next**: When the driver arrives at the dock, the receiving supervisor shares this code with the driver. When the driver enters it into their mobile app, the trip is verified and closed.

---

### Action Card 5: Monthly Invoices & Statement Downloads
- **Screen**: `/invoices`
- **What You See**: Historical verified monthly billing statements with gross billing, trip count, itemized toll fees, and payment status.
- **What You Do**:
  1. Select the billing month (e.g., `October 2026`).
  2. Click **"Download Excel"** for a full itemized trip breakdown or **"View Statement"** to inspect line items online.
- **What Happens Next**: The exported report contains all trip dates, vehicle registration numbers, driver names, pickup/drop locations, and individual toll receipts.

---

## 4. Commercial Driver Field Guide (Mobile App)

**Actor**: Commercial Driver (Rajesh)  
**Interface**: HireD Driver Mobile Application (Flutter on Android/iOS)

---

### Action Card 1: Driver Registration & 4-Document KYC Submission
- **Screen**: Mobile App -> Sign Up / Onboarding
- **What You See**: A multi-step onboarding wizard requesting personal details, driving license, and banking coordinates.
- **What You Do**:
  1. Enter your mobile number, submit the SMS verification OTP (`123456` in development), and set a 6-digit security PIN.
  2. Enter your Full Name, Operating District, and Driving License number.
  3. Use your phone camera to capture clear photos of:
     - Driving License (Front & Back)
     - Aadhaar Card / Identity Proof
     - PAN Card
     - Bank Passbook / Cancelled Cheque (for weekly wallet payouts)
  4. Tap **"Submit Application"**.
- **What Happens Next**: Your dossier is submitted to the central dispatch verification desk in status `PENDING_REVIEW`. You will receive an SMS confirmation once approved.

---

### Action Card 2: Setting Duty Status & Availability
- **Screen**: Home Screen -> Duty Toggle
- **What You See**: A prominent switch at the top of the home screen showing your current status: **OFFLINE** (Grey) or **ONLINE** (Green).
- **What You Do**:
  - Tap the switch to toggle **ONLINE** when ready to receive driving assignments.
  - Open the **Calendar** tab to mark scheduled leave or unavailable dates in advance.
- **What Happens Next**: When **ONLINE**, central dispatch can assign you to upcoming freight trips matching your certified vehicle class.

---

### Action Card 3: Receiving an Assignment & Pre-Trip Start
- **Screen**: Trips Tab -> Assigned Trip Card
- **What You See**: A card showing your assigned trip: Company Name (e.g., Apex Retail), Assigned Fleet Vehicle (e.g., Tata Ace `KA-01-AB-1234`), Pickup Address, and Destination Address.
- **What You Do**:
  1. Tap the trip card to inspect the route details and cargo notes.
  2. Tap **"Verify Identity Selfie"** and take a quick front-facing selfie in good lighting.
  3. Drag the blue **"Slide to Start Trip"** bar across the screen.
- **What Happens Next**: The trip status transitions to `ONGOING`. Real-time GPS location sharing activates, and the corporate client can track the vehicle.

---

### Action Card 4: Logging In-Transit Road Expenses
- **Screen**: Active Trip Screen -> **"Log Expense"**
- **What You See**: An expense entry sheet with category selection (`Fuel`, `Toll`, `Parking`, `Food`, `Accommodation`), amount input, and receipt camera button.
- **What You Do**:
  1. Select the expense category (e.g., `Toll`).
  2. Enter the exact amount paid (e.g., `₹140.00`).
  3. Tap **"Take Receipt Photo"** to photograph the physical toll ticket or fuel slip.
  4. Tap **"Save Expense"**.
- **What Happens Next**: The receipt is saved locally and uploaded via S3 presigned URL. The expense appears in the post-trip audit summary for admin reimbursement.
- **Offline Behavior**: If you are in a highway cellular dead zone, the receipt is stored in your phone's offline SQLite queue and syncs automatically once 4G returns.

---

### Action Card 5: Trip Completion via Destination Drop OTP
- **Screen**: Active Trip Screen -> **"Complete Trip"**
- **What You See**: An OTP entry screen with four / six numeric input boxes.
- **What You Do**:
  1. Upon physical arrival at the warehouse or receiving dock, request the **Drop OTP code** from the receiving storekeeper or dock supervisor.
  2. Enter the numeric code into the app.
  3. Tap **"Verify & Complete Delivery"**.
- **What Happens Next**:
  - The system validates the OTP atomically in the database.
  - The trip status updates to `CLOSED`.
  - Your agreed driver payout share (e.g., 85% of trip fare) is credited to your digital wallet ledger.
  - A completion summary screen displays your net earnings and total kilometers driven.

---

### Action Card 6: Checking Digital Wallet & Payout History
- **Screen**: Wallet Tab
- **What You See**: Your running wallet balance (₹) and a ledger of completed trips, credits, approved expense reimbursements, and bank transfers.
- **What You Do**: Review daily or weekly earnings breakdowns. Tap any ledger entry to view the corresponding trip number and payout timestamp.
