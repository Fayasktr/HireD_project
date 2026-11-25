# HireD Phase 2: Product Requirements Document

| | |
|---|---|
| **Product** | HireD (driver and trip management platform) |
| **Release** | Phase 2, enhancements to the Phase 1 MVP |
| **Status** | Draft v2. Source spec converted to PRD, with decisions proposed for open items |
| **Owner** | TBD |
| **Source** | HireD Phase 2 Specification, Sections 2.0 to 2.13 and Appendix A |

**Legend**
- **[Source]**: stated in the original specification.
- **[Decided]**: the original spec left this undefined or conflicting. I chose a resolution so the PRD is buildable. These are **proposals, not business-confirmed**. Ops, Accounts and HR must validate them before build.
- **[Open]**: cannot be decided without business data (rupee values, legal advice, operating hours). Listed again in Section 12.

---

## 1. Overview

### 1.1 Background
Phase 1 delivered an MVP where B2B partners order driver-led vehicle trips, drivers execute them in the Driver App, and payouts used a fixed split (for example 70/30). Phase 2 replaces the split with a driver-type payout model and adds roles, region scoping, driver onboarding and availability, credit limits, distance verification and billing controls.

### 1.2 Problem statement
- Payouts cannot reflect different driver arrangements (salaried, commission, outsourced).
- Trip distance is not independently verified, which causes payout leakage and disputes.
- Staff have no role or region boundaries, so financial data is widely exposed.
- Driver onboarding, availability and leave are informal.
- B2B credit exposure and billing approvals have no systemic control.

### 1.3 Goals
1. Pay drivers correctly by type, with an auditable calculation per trip.
2. Verify distance using odometer photos and readings cross-checked against GPS.
3. Restrict staff access by role and region, with approvals for sensitive edits.
4. Structure driver onboarding (lead to active) and daily availability.
5. Control B2B exposure through price charts and revolving credit limits.
6. Enforce one consistent trip flow: photos, arrival checks, OTP closure.
7. Separate B2B and B2C trips and add maker-checker billing.

### 1.4 Non-goals
- B2C customer self-service portal (Admin creates B2C trips manually) [Source].
- Redefining unchanged Phase 1 flows (30-minute yard rule, basic OTP, four default photo angles).
- Statutory payroll processing (PF, ESI, tax). [Decided] out of scope for Phase 2; confirm with HR.
- Rating-driven assignment or payout (see FR-834).
- Time-of-day surcharges on client billing (see FR-1004).

### 1.5 Success metrics [Proposed, not in source]
- Trips with complete photo and odometer evidence: target near 100%.
- Share of trips flagged for odometer/GPS discrepancy, and average review time.
- Payout disputes per 100 trips.
- Driver actions resolved within the 3-hour rule.
- Days from lead sign-up to activation.
- Days from month end to shared client statement.

---

## 2. Users and roles

| Role | Scope |
|---|---|
| Super Admin | Full access across all regions and modules; manages accounts, roles, permissions |
| Admin | Operational administration, scoped to assigned regions; driver settings, approvals, exceptions |
| Operations Executive | Orders and trips: accept/reject, assign drivers, edit trips before start, receive delay alerts |
| HR | Driver leads, onboarding, availability, directory, price-chart updates (subject to approval) |
| Accounts | Trip amounts, price visibility, monthly and B2C billing, financial reports |
| Lead/Head | Oversight within a region; approvals and escalations |
| Driver | Driver App: sign-up, then trips and wallet after activation |
| B2B Partner | B2B portal: price chart, credit, OTP, statements |
| Customer | Receives dynamic link, reads OTP to driver, optionally rates |

---

## 3. Scope summary

| Area | Phase 2 requirement |
|---|---|
| Driver types | Salaried; Commission (Full-Time, Part-Time); Outsourced |
| Salaried payout | Fixed monthly salary plus 25% of driver-chart payout (editable; global default, per-driver override) |
| Commission payout | Driver per-km price chart, both subtypes |
| Outsourced payout | Share entered manually per trip |
| Distance | Odometer start/end with photos; GPS comparison |
| B2B categories | Delivery, Return, Vehicle Change, Other Works |
| B2C | Separate entity: One Way, Round Trip; created manually by Admin |
| Photos | Required for every trip category |

---

## 4. Functional requirements

### 4.1 Roles, permissions and approvals (FR-1xx)

- **FR-101** [Source] Roles in Section 2 exist with the stated scopes.
- **FR-102** [Source] Approval rules are permission-driven (configurable), not hard-coded to role names.
- **FR-103** Permission matrix. [Decided] Accounts rows added, because the source text says Accounts chart edits need Admin acceptance but the source table omitted them.

| Item | Direct edit | Approval / restriction |
|---|---|---|
| Driver payout chart and salaried percentage | Admin; Head where permitted | HR or Accounts edits need Admin or Head approval |
| Client trip price charts | Admin; Head where permitted | HR or Accounts edits need Admin or Head approval |
| Company credit limit | Admin only | Accounts or HR changes need Admin or Head approval |
| B2C packages | Admin, Super Admin | Others need Admin or Super Admin approval |
| Trip amount | Accounts, Admin | Other roles need explicit permission |
| Trip details before start | Operations Executive, Admin | Blocked after start |
| Outsourced driver share | Admin | [Decided] Operations Executive can propose; Admin confirms; amounts above a configurable limit need Head approval |
| Distance discrepancy decision | Admin / authorized reviewer | Driver explanation required above threshold |
| Back-dated trip | Admin and users Admin grants access to | Separate record; review required before billing and payout |

- **FR-104** [Source] Price visibility: HR sees price charts needed for its work but no trip-level financial amounts. Accounts views and edits permitted financial data; controlled chart edits need Admin acceptance. Admin, Head, Super Admin are assumed to have price visibility. Operations Executives see no prices unless granted.

### 4.2 Region-wise access (FR-2xx)

- **FR-201** [Source] Every staff account has one or more regions and sees only orders, trips, drivers and reports for them.
- **FR-202** [Source] Super Admin sees all regions.
- **FR-203** [Source] Add a region field to Orders, Trips, Drivers, Driver Leads, B2B Partners.
- **FR-204** [Decided] A trip's region is its **pickup region**. A B2B partner can have several regions; its trips fall into the region of each pickup.
- **FR-205** [Decided] Accounts users can see a partner's billing if they are assigned to any region the partner operates in; monthly statements consolidate across regions.

### 4.3 Driver sign-up, leads and activation (FR-3xx)

- **FR-301** [Source] Before approval a new driver sees only the sign-up flow.
- **FR-302** [Source] Sign-up collects: name, phone; address; interested region(s) (multi-select); current location; Driver License, Aadhar, PAN, Police Clearance Certificate.
- **FR-303** [Decided] "Current location, including the relevant location for the closed region" is unclear in the source. Capture current location as address plus region dropdown. The term "closed region" is dropped until the business explains it.
- **FR-304** [Source] Sign-ups appear in a separate **Driver Leads** section, apart from the Driver Directory.
- **FR-305** [Decided] Verification stages: Submitted, Under review, Documents verified (or Rejected with reason, driver can re-upload), Approved, Active. All four documents are mandatory.
- **FR-306** [Source] Only when a lead becomes active does the driver gain access to assigned orders, order details, trip execution and the Driver Wallet.

### 4.4 Driver availability (FR-4xx)

- **FR-401** [Source] Admin enters the driver's first-week availability after activation; it appears in the Driver App.
- **FR-402** [Source] Each day the driver is asked whether they are available the next day (Yes/No).
- **FR-403** [Decided] Prompt is sent at a fixed configurable time (default 6 PM local).
- **FR-404** [Decided] A **No** creates a leave/unavailability request pending Admin approval. **No answer** shows as "not marked" and the driver cannot be assigned without an Operations Executive confirming override.
- **FR-405** [Source] Unavailability takes effect only after Admin approval; pending requests show on the assignment screen. [Decided] Until approved, the driver stays assignable but flagged.
- **FR-406** [Source] Any driver action needing Admin attention must be resolved within 3 hours; overdue items escalate to Lead/Head and show as dashboard alerts. [Decided] The 3-hour clock runs only inside configured operating hours. [Open] default operating hours.

### 4.5 Driver types and payout (FR-5xx)

- **FR-501** [Source] Add Driver Type per driver: Salaried, Commission (Full-Time or Part-Time), Outsourced.

**Salaried**
- **FR-502** [Source] Payout = fixed monthly salary + 25% of the applicable driver-chart payout.
- **FR-503** [Decided] "Applicable chart" is the same driver per-km chart used for Commission drivers.
- **FR-504** [Source] The percentage is Admin-editable: global default with per-driver override.
- **FR-505** [Source] The percentage used is stored on each trip's payout record.
- **FR-506** [Source] Salary and trip earnings are displayed separately in the wallet and payroll reports.

**Commission (Full-Time and Part-Time)**
- **FR-507** [Source] Both subtypes use the same driver per-km chart. Payout comes from distance band and time-of-day rate.
- **FR-508** [Decided] Bands are half-open: 0 to under 10 km, 10 to under 15 km, 15 km and above. The source example overlapped at exactly 10 km. [Open] the rate for 15 km and above, and any bands beyond.

| Distance band | Standard | After 8 PM |
|---|---|---|
| 0 to under 10 km | ₹200 | ₹300 |
| 10 to under 15 km | ₹250 | ₹350 |
| 15 km and above | [Open] | [Open] |

- **FR-509** [Decided] The rate is chosen by the trip's **start time**. The "after hours" window is configurable; default 8 PM to 6 AM. A trip starting before 8 PM and ending after still pays the standard rate.
- **FR-510** [Source] Admin manages the chart and its effective dates.

**Outsourced**
- **FR-511** [Source] External drivers for emergencies or extra demand; agreed share entered manually per trip and adjustable.
- **FR-512** [Source] Trip stores the share, who configured it and payment status.
- **FR-513** [Source] Reported separately from Salaried and Commission payouts.
- **FR-514** [Decided] Outsourced trips still require photos and odometer records. If the outsourced driver has no app access, an Operations Executive records the evidence on their behalf and the trip is flagged "evidence entered by staff".
- **FR-515** [Decided] Share changes after entry are logged with editor and reason.

### 4.6 Distance calculation and verification (FR-6xx)

- **FR-601** [Source] At start the driver photographs the odometer and enters the reading; at completion the same.
- **FR-602** [Source] Odometer Distance = Ending Reading minus Starting Reading. Photos and readings are stored on the trip.
- **FR-603** [Decided] "Start" means vehicle pickup (leaving the yard for Delivery; collection point for Return). Distance driven to reach the first point is **not** paid in Phase 2.
- **FR-604** [Source] GPS tracking records distance; the system records the difference from odometer distance.
- **FR-605** [Source] If the difference exceeds a configured threshold, the driver must explain; Admin sees discrepancy and explanation.
- **FR-606** [Decided] Default threshold: 10% of odometer distance (configurable). [Open] confirm the figure from Phase 1 data.
- **FR-607** [Source] Odometer is the payout input; GPS verifies and never silently replaces it.
- **FR-608** [Decided] If GPS data is missing or poor, the trip is flagged "GPS unavailable" and needs Admin review before wallet credit.
- **FR-609** [Decided] Trips with a discrepancy above threshold, missing GPS, or a missing/unreadable odometer photo are **held** until reviewed. Clean trips credit automatically on close.
- **FR-610** [Source] Admin corrections are auditable and retain original readings.

### 4.7 Wallet, payroll and history (FR-7xx)

- **FR-701** [Source] On trip close the system calculates the payout by driver type and applicable chart, percentage or outsourced share.
- **FR-702** [Decided] Wallet credit is immediate for clean trips and pending for held trips (FR-609).
- **FR-703** [Source] Trip Payroll Report and Driver Wallet show: driver type and trip reference; odometer readings and photos; odometer distance, GPS distance, discrepancy; chart version and time band; percentage or outsourced share; adjustments, approvals, payout status.
- **FR-704** [Source] Each chart or percentage change carries an effective date; trips keep the configuration used; later edits never rewrite history.
- **FR-705** [Source] Monthly salary is recorded separately from trip credits. [Decided] Salary appears in the wallet as an informational line and is paid through payroll, not withdrawn from the wallet.
- **FR-706** [Open] Wallet withdrawal/settlement cadence and method. Not defined in the source and needs Accounts input.

### 4.8 Trip categories and flows (FR-8xx)

Trips are two entities, **B2B** and **B2C**. B2C is not a B2B category [Source].

**B2B Delivery** [Source]: vehicle taken from the partner's yard to the selected destination; 30-minute early yard-arrival rule; common photo, odometer, GPS rules; closed by OTP/customer confirmation.

**B2B Return** [Source]: collected from a specified location; destination is the partner's yard; photo and distance records mandatory.
- **FR-801** [Decided] For Return, ETA monitoring and the early-arrival rule apply to the **collection point** (the first required point). Arrival at the yard is recorded as the drop confirmation.
- **FR-802** [Decided] Return closes by OTP sent to the yard receiver contact on the trip and shown in the B2B portal.

**B2B Vehicle Change** [Source]: its own category, filterable.
- **FR-803** [Decided] Flow: Delivery template plus a handover checklist (photos of both vehicles, key handover), closed by OTP from the receiver. [Open] ops to validate steps.

**B2B Other Works** [Source]: miscellaneous service trips; details capture the work type.
- **FR-804** [Decided] Admin configures a checklist per work type; default is the common requirements; OTP closure is optional per work type. The yard rule does not apply unless the work type enables it.

**B2C (One Way, Round Trip)**
- **FR-805** [Source] Created manually by Admin; priced from B2C packages; trip type stored; Accounts notified on completion.
- **FR-806** [Decided] Round Trip returns to the original pickup point. Packages define included waiting time and excess waiting charge. [Open] package values.
- **FR-807** [Decided] B2C closes with an OTP sent by dynamic link to the customer phone number on the trip. Admin can view the OTP; there is no portal.

**Common requirements for all trips** [Source]
- **FR-810** Photos are mandatory. Four vehicle angles by default; Admin configures angles/checkpoints; workflow defines capture timing; selfie or handover photos where required.
- **FR-811** Start and end odometer photo and reading; GPS distance; comparison per Section 4.6.
- **FR-812** Drivers can record expenses; OTP closes the trip where applicable; customer rating captured via link; record retains photos, readings, GPS data, expenses, closure info.

**Yard arrival, ETA and delay**
- **FR-820** [Source] Early-arrival rule applies to Delivery and Return; Admin configures the interval.
- **FR-821** [Source] Driver starts the journey to the first required point from the app; system monitors progress and ETA.
- **FR-822** [Source] If the driver is not on course, push notification goes to the Admin side, primarily Operations Executives.
- **FR-823** [Source] Late arrival shows to Admin and can affect rating; on-time arrival adds a positive point.
- **FR-824** [Source] Rule does not apply to B2C or Other Works unless their workflow requires it.

**OTP link and customer rating**
- **FR-830** [Source] On reaching the drop/confirmation point a dynamic link is sent; OTP becomes available after arrival is confirmed and shows in the B2B portal.
- **FR-831** [Source] Customer reads the OTP; the driver enters it to close the trip.
- **FR-832** [Decided] Link goes to the destination receiver contact on the trip; the partner contact sees the OTP in the portal. Link expires on trip close or after 24 hours, whichever is earlier.
- **FR-833** [Decided] Rating is 1 to 5 stars.
- **FR-834** [Decided] In Phase 2 ratings are informational: on-time +1, late −1, customer stars shown separately, all visible to Admin only. They do **not** affect assignment or payout. Revisit in Phase 3.

### 4.9 Trip dashboard and Total Trips (FR-9xx) [Source]

- **FR-901** Dashboard lists today's trips with status; completed trips hidden unless the completed filter is on.
- **FR-902** Shows delayed trips, cautions, alerts, active trips, driver availability, today's order volume.
- **FR-903** Filters: B2B/B2C, category, B2C type, status, region, date.
- **FR-904** Highlights odometer/GPS discrepancies and review status.
- **FR-905** Total Trips lists all converted, manual B2C and authorized back-dated trips with the same filters.

### 4.10 Client price chart and credit limit (FR-10xx)

- **FR-1001** [Source] Client billing is per trip, based on kilometres. Global chart by default; per-company chart overrides.
- **FR-1002** [Source] The applicable chart shows in the company's B2B portal.
- **FR-1003** [Source] Client rates are separate from driver payout rates.
- **FR-1004** [Decided] No time-of-day surcharge on client billing in Phase 2.
- **FR-1005** [Decided] **Billing distance** is the odometer distance, using the reviewed value if a discrepancy was corrected. The source never stated this.
- **FR-1006** [Source] Credit limit is set at company creation and is revolving. Example: limit ₹100, ₹50 trip leaves ₹50; ₹50 payment recorded restores ₹100.
- **FR-1007** [Decided] Used credit = unpaid billed amounts + completed unbilled trips + estimated charge of accepted and in-progress orders. This stops exposure exceeding the limit through orders still running.
- **FR-1008** [Source] Admin/Accounts views and the B2B portal show limit, used and available credit; Admin and Accounts are notified when a company reaches or exceeds the limit.
- **FR-1009** [Decided] If a new order would exceed available credit it is **held** for Admin decision (approve with reason, or reject). It is not auto-blocked.
- **FR-1010** [Decided] Credit notes and refunds restore credit; partial payments restore credit by the amount recorded; disputed trips stay counted and are flagged until resolved.

### 4.11 Trip editing, back-dated trips and fields (FR-11xx)

- **FR-1101** [Source] Before start an Operations Executive or Admin can edit a trip; driver, Admin and any affected B2B partner are notified. Edits are blocked after start except authorized correction flows.
- **FR-1102** [Source] Only Accounts and Admin edit trip amounts.
- **FR-1103** [Source] ETA and travel time are calculated for every leg.
- **FR-1104** [Source] Corrections to odometer, distance or discrepancy decisions keep original and corrected values, reason, editor, timestamp and approval history.
- **FR-1105** [Source] Admin and granted users can create back-dated trips, handled separately, with an Admin reminder.
- **FR-1106** [Decided] Back-dated trips cannot have live photos or GPS. Admin enters odometer readings with a mandatory reason; photos are optional; the trip is flagged "manual evidence". The Admin reminder is a pending-review task: the trip must be reviewed by a second authorized user before payout or billing.
- **FR-1107** [Source] Additional phone numbers allowed; email optional.

### 4.12 Billing and verification (FR-12xx)

- **FR-1201** [Source] Completed B2B trips go to Accounts for monthly billing; B2C trips go individually.
- **FR-1202** [Decided] "Two-person approval" means maker-checker: one creator and one independent approver, and the approver cannot be the creator.
- **FR-1203** [Source] Flow retained: trip closes, payout calculated and credited subject to verification, trip report generated, month-end statement consolidated, verified, shared in the B2B portal.
- **FR-1204** [Source] Driver payroll (4.5) and client billing (4.10) stay separate.

---

## 5. Notifications

| Trigger | Notified |
|---|---|
| Driver not on course for ETA | Operations Executive, Admin |
| Driver late at yard | Admin side; rating updated |
| Driver answers No / no answer | Admin side |
| Driver action awaiting Admin (3-hour rule) | Admin; Lead/Head if overdue |
| Delayed trip or caution | Dashboard, Admin side |
| Company reaches/exceeds credit limit | Admin, Accounts, B2B portal |
| Order held for credit | Admin |
| Price chart or credit limit edited by HR/Accounts | Admin or Head for approval |
| Trip edited before start | Everyone concerned |
| Back-dated trip created | Admin reminder; reviewer task |
| B2C trip completed | Accounts |
| Odometer/GPS difference over threshold | Driver prompted; Admin/reviewer notified |
| Discrepancy reviewed or corrected | Relevant Admin/Accounts; audit kept |
| Driver leave request | Admin for approval |

---

## 6. Key business rules [Source Appendix A, plus decisions]

1. Driver payout and client billing rates are separate.
2. Salaried: fixed salary + configured percentage of driver chart payout.
3. Commission Full-Time and Part-Time use the driver per-km chart.
4. Outsourced share is set per trip.
5. Odometer sets payout distance; GPS verifies.
6. Significant discrepancies need a driver explanation. [Decided] Flagged trips are held for review.
7. Every trip requires photo evidence and odometer records (back-dated trips: see FR-1106).
8. B2B categories: Delivery, Return, Vehicle Change, Other Works.
9. B2C is a separate entity, created manually by Admin.
10. Credit is revolving; [Decided] accepted and in-progress orders count as reserved credit.
11. Historical trips keep the configuration used at the time.
12. Financial changes, distance corrections and approvals are auditable.
13. [Decided] Client billing uses odometer distance.

---

## 7. Data model changes [Proposed]

- **Driver:** driver_type, subtype, regions[], salary, salary_percentage_override, status (lead/active), documents, verification stage.
- **Trip:** entity, category/type, pickup region, start/end odometer value and photo, odometer distance, GPS distance, discrepancy, explanation, review status, hold flag, payout snapshot (chart version, time band, percentage or outsourced share, configured by, payment status), back-dated flag, evidence-entered-by-staff flag, expenses.
- **Charts:** driver payout chart, client price charts (global and per company), B2C packages, all versioned with effective dates.
- **B2B Partner:** regions, credit limit, used and reserved credit.
- **Audit log:** all financial edits, distance corrections, approvals.

---

## 8. Non-functional requirements [Proposed]

- **Auditability:** immutable history for payout, price, credit and distance changes.
- **Privacy and compliance:** Aadhar, PAN and police certificates are sensitive. GPS tracking needs driver consent. Define encryption, masking, retention and access with legal counsel; check Aadhaar storage rules against current UIDAI and data-protection requirements.
- **Reliability:** Driver App must handle poor networks for photos, odometer entry and OTP.
- **Performance:** dashboards and filters stay responsive at regional volumes (volumes not stated in source).

---

## 9. Dependencies and assumptions

- Phase 1 behaviours are referenced but not specified: 30-minute rule, OTP flow, four-angle photos, payout and wallet flow. The Phase 1 document is needed for build.
- GPS and push infrastructure exist in the Driver App.
- Admin, Head and Super Admin are assumed to have price visibility (source wording).

---

## 10. Release considerations [Proposed]

- Migration from the 70/30 split: keep Phase 1 trips on their original calculation; apply the driver-type model from a go-live effective date.
- Before go-live seed the global driver chart, global client chart, and default 25%.
- Suggested sequence: roles and regions, driver onboarding and types, charts and payout, distance verification, credit limit and billing controls.

---

## 11. Conflicts found in the source and how this PRD resolves them

| # | Conflict or gap in source | Resolution in this PRD |
|---|---|---|
| 1 | Client billing distance source undefined | Odometer distance, reviewed value if corrected (FR-1005) |
| 2 | Example bands overlap at 10 km | Half-open bands; rate above 15 km left open (FR-508) |
| 3 | Time-of-day rate boundary undefined | Trip start time decides (FR-509) |
| 4 | Yard rule vs Return trip direction | Rule applies to Return collection point (FR-801) |
| 5 | Return trip closure undefined | OTP to yard receiver (FR-802) |
| 6 | B2C OTP with no portal | OTP link to customer phone (FR-807) |
| 7 | Back-dated trips vs mandatory evidence | Manual evidence plus second-reviewer approval (FR-1106) |
| 8 | Payout trusts self-entered odometer; threshold and missing GPS undefined | 10% default, missing GPS flagged, flagged trips held (FR-606 to 609) |
| 9 | Outsourced share role undefined; no control | Admin sets, Head approves above limit, evidence required (FR-514, 103) |
| 10 | Accounts chart edits absent from permission table | Rows added (FR-103) |
| 11 | "Two-person" vs maker-checker | Creator plus one independent approver (FR-1202) |
| 12 | Credit counts only completed trips; enforcement undefined | Reserved credit; hold for Admin (FR-1007, 1009, 1010) |
| 13 | Region rules for cross-region partners unclear | Pickup region; cross-region statements (FR-204, 205) |
| 14 | Availability No vs approval; prompt time; 3-hour clock | Defined (FR-403 to 406) |
| 15 | Salaried "applicable chart" undefined | Same chart as Commission (FR-503) |
| 16 | Wallet verification rules undefined | Auto-credit clean trips, hold flagged (FR-702) |
| 17 | Rating consequences undefined | Informational only in Phase 2 (FR-834) |
| 18 | Odometer start point ambiguous | Vehicle pickup; positioning distance unpaid (FR-603) |
| 19 | Spec called "Finalized" yet ~20 items undecided | PRD status Draft v2 until Section 12 closes |
| 20 | Employment, monitoring-consent and data-protection risk (my observation, not in source) | Legal and HR review before launch (Section 8) |

---

## 12. Remaining open items (need business input)

1. Rupee rates for the 15 km and above band and any bands beyond.
2. Confirm 10% discrepancy threshold and the outsourced-share approval limit.
3. Default operating hours for the 3-hour rule and the daily availability prompt time.
4. Wallet withdrawal or settlement cadence and method.
5. B2C package values, Round Trip waiting-time inclusions and excess charge.
6. Vehicle Change handover steps, validated by Operations.
7. Exact meaning of "closed region" in driver sign-up.
8. Legal review: ID document storage, GPS consent, salaried-driver payroll obligations.
9. Business sign-off on every item marked **[Decided]**.