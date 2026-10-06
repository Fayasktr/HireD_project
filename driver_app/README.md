# HireD Driver App

A Flutter-based cross-platform mobile application for drivers in the HireD ecosystem.

The Driver App allows drivers to:

- Complete onboarding
- Upload required documents
- Manage availability
- View assigned trips
- Start and complete trips
- Upload trip expenses
- Track earnings through a wallet
- View trip history
- Contact support during operational issues

This application is built using Clean Architecture principles to ensure scalability, maintainability, testability, and long-term developer productivity.

---

# Overview

HireD is a B2B transport operations platform consisting of:

- Admin Portal
- B2B Partner Portal
- Driver Mobile App
- Backend API

The Driver App is responsible only for driver-facing operations.

The app communicates with the backend through REST APIs and receives real-time updates through WebSocket connections.

---



# Core Features



## Authentication

Supported authentication methods:

#### Email Authentication

Registration Fields:

- Full Name
- Mobile Number
- Email Address
- Password
- Confirm Password

Flow:

```text
Create Account
    ↓
Phone Verification
    ↓
Onboarding
````



## Driver Onboarding

New drivers must complete onboarding before receiving trips.

#### Personal Details
- Full Name
- Mobile Number
- Email Address
 
#### Operating Location
 
Required:
- District
- Pincode
 
Optional:
- Area / Locality
 
Note: The app collects the driver's operating location rather than the residential address.
 
Example:
 
Residential Address:
Kozhikode
 
Operating Location:
Ernakulam
 
Administrators use operating location when assigning trips.



### Required Documents

(PRD Requirement)

- Driving License
- Aadhaar Card
- PAN Card
- Police Clearance Certificate (PCC)



#### Vehicle Information

(Platform Enhancement)

Required:

- Vehicle Type
- Vehicle Number

Optional:

- Vehicle Model
- Vehicle Photo

Purpose:

Vehicle information assists administrators in assigning suitable trips to drivers.



### Approval Flow

```text
Registration
    ↓
Phone Verification
    ↓
Operating Location
    ↓
Driving License
    ↓
Aadhaar
    ↓
PAN
    ↓
PCC
    ↓
Vehicle Information
    ↓
Review Application
    ↓
Submit Application
    ↓
Pending Approval
    ↓
Admin Activation
    ↓
App Access
```

Until activation, drivers remain on the Approval Pending screen.

---



## Availability Management

Drivers can:

- Mark themselves Online
- Mark themselves Offline
- Block future dates

Example:

```text
10 Oct → Unavailable
11 Oct → Unavailable
12 Oct → Available
```

Admins use this information while assigning trips.

---



## Assigned Trips

Drivers can:

- View assigned trips
- View trip details
- View pickup and destination
- View trip schedule
- Open route in Google Maps
- Add trip to calendar

---



## Trip Concerns



### Pre-Trip Concern

Used before trip start.

Examples:

- Schedule Conflict
- Family Emergency
- Vehicle Issue
- Unable To Reach Pickup Point
- Other

Purpose:

Allow drivers to notify administrators before trip execution.

---



## Start Trip

Trip flow:

```text
Assigned
    ↓
Upload Selfie
    ↓
Start Trip
    ↓
Trip Ongoing
```

Current device location is recorded:

- Latitude
- Longitude
- Timestamp

Location is recorded for auditing purposes only.

Location never blocks user actions.

---



## Emergency Reporting

Used during active trips.

Available options:

- Accident
- Flat Tire
- Vehicle Breakdown
- Medical Emergency
- Police Issue
- Other

Emergency report captures:

- Concern Type
- Description
- Current Location
- Timestamp

After submission:

```text
Emergency Logged
↓
Contact Support Option Presented
```

This creates an operational record while still allowing immediate assistance.

---



## Expense Management

Drivers can upload expense records.

Each expense contains:

- Amount
- Description
- Receipt Image

Examples:

- Fuel
- Toll
- Parking
- Food
- Accommodation

---



## Trip Completion

Trip completion requires:

```text
Expenses Submitted
        ↓
OTP Verification
        ↓
Trip Closed
```

OTP is provided by the customer.

If OTP cannot be obtained:

- Driver contacts customer
- Driver contacts HireD Support

No special OTP exception workflow exists inside the app.

---



## Wallet

Display-only wallet.

Features:

- Current Balance
- Total Earnings
- Wallet History
- Per Trip Credits

No in-app withdrawal system exists.

Payouts are handled manually by HireD operations.

---



## Trip History

Drivers can view:

- Completed Trips
- Cancelled Trips
- Concern History
- Expense Records
- Earnings Records

---



## Profile

Current profile functionality:

- View profile
- View onboarding information
- View uploaded documents
- View vehicle information

Editing is currently restricted.

Future versions may allow update requests.

---



## Support

Drivers can access:

- Support Contact Details
- Company Contact Information
- Terms & Conditions
- Privacy Policy

---



# Architecture

The application follows Clean Architecture.

Benefits:

- Scalability
- Testability
- Separation of Concerns
- Easier onboarding for developers
- Easier onboarding for AI Agents

---



# Layer Structure

```text
Presentation Layer
        ↓
Domain Layer
        ↓
Data Layer
```



### Presentation Layer

Responsible for:

- UI
- State Management
- User Interaction

Never contains business logic.

---



### Domain Layer

Responsible for:

- Business Rules
- Entities
- Use Cases
- Repository Contracts

This is the core of the application.

The Domain Layer must never depend on Flutter.

---



### Data Layer

Responsible for:

- API Calls
- DTOs
- Repository Implementations
- Local Cache
- WebSockets

---



# State Management

Recommended:

```text
Riverpod
```

Reasons:

- Testability
- Dependency Injection
- Compile-time safety
- Scalability

---



# Project Structure

```text
lib/
│
├── core/
│
├── config/
│
├── shared/
│
├── features/
│
└── main.dart
```

---



# Core Module

Contains reusable system-wide functionality.

```text
core/
│
├── constants/
├── exceptions/
├── failures/
├── network/
├── storage/
├── utils/
├── services/
├── widgets/
└── extensions/
```

Examples:

```text
ApiClient
ConnectivityService
LoggerService
PermissionService
LocationService
```

---



# Config Module

Application configuration.

```text
config/
│
├── routes/
├── themes/
├── flavors/
└── environment/
```

---



# Shared Module

Reusable business-independent components.

```text
shared/
│
├── models/
├── widgets/
├── enums/
├── mixins/
└── providers/
```

---



# Feature-Based Organization

Every business feature is isolated.

```text
features/
│
├── authentication/
├── phone_verification/
├── onboarding/
├── approval/
├── availability/
├── trip_management/
├── concerns/
├── expenses/
├── wallet/
├── trip_history/
├── maps/
├── profile/
└── support/
```

### Onboarding Feature Structure

```text
onboarding/
│
├── operating_location/
├── driving_license/
├── aadhaar/
├── pan/
├── pcc/
├── vehicle_details/
├── application_review/
└── application_submission/
```
---

# Feature Structure

Every feature follows the same architecture.

```text
feature_name/
│
├── data/
│
├── domain/
│
├── presentation/
│
└── di/
```

---



# Data Layer

```text
data/
│
├── datasources/
├── dtos/
├── repositories/
└── mappers/
```

---



# Domain Layer

```text
domain/
│
├── entities/
├── repositories/
└── usecases/
```

---



# Presentation Layer

```text
presentation/
│
├── screens/
├── widgets/
├── providers/
├── controllers/
└── states/
```

---



# Dependency Injection

Each feature exposes its own dependency registrations.

Example:

```text
authentication/
└── di/
    └── authentication_injection.dart
```

Global dependency registration:

```text
core/di/
```

---



# Naming Conventions



## Files

Use snake_case

✅

```text
trip_details_screen.dart
wallet_repository.dart
start_trip_usecase.dart
```

---



## Classes

Use PascalCase

✅

```dart
TripRepository
StartTripUsecase
WalletScreen
```

---



## Variables

Use camelCase

✅

```dart
driverId
tripAmount
walletBalance
```

---



## Providers

Pattern:

```dart
tripListProvider
walletProvider
authStateProvider
```

---



## DTOs

Pattern:

```dart
TripDto
ExpenseDto
DriverDto
```

---



## Entities

Pattern:

```dart
Trip
Expense
Driver
WalletTransaction
```

---



# Real-Time Updates

WebSockets will be used where possible.

Examples:

- Trip Assigned
- Trip Updated
- Driver Activated
- Concern Status Updated

Avoid unnecessary polling.

---



# Location Tracking Rules

Location should only be captured during:

- Start Trip
- Emergency Report
- End Trip

Never continuously track drivers.

Purpose:

- Audit Trail
- Operational Support

Not employee surveillance.

---



# Security Guidelines

Never store:

- Plain Text Passwords
- Access Tokens in Shared Preferences
- Sensitive Documents Unencrypted

Use:

```text
flutter_secure_storage
```

for sensitive data.

---



# Offline Strategy

Cached data:

- User Profile
- Assigned Trips
- Availability

App should remain usable under poor network conditions.

---



# Testing Structure

```text
test/
│
├── unit/
├── widget/
├── integration/
└── mocks/
```

Coverage focus:

- Use Cases
- Repository Implementations
- State Management
- Critical Workflows

---



# Important Principles



## Principle 1

Business Logic belongs inside:

```text
domain/usecases
```

NOT inside UI screens.

---



## Principle 2

Repositories should hide implementation details.

UI should never know:

- REST API
- WebSocket
- SQLite
- Cache

---



## Principle 3

Features communicate through contracts.

Avoid direct feature-to-feature dependencies.

---



## Principle 4

Every new feature must follow the existing folder structure.

Do not create custom architecture for individual modules.

Consistency is more important than cleverness.

---



# Future Enhancements

Potential future improvements:

- Profile Update Requests
- Push Notifications
- Driver Ratings
- Wallet Redemption Requests
- Vehicle Verification
- Offline Expense Synchronization
- Multi-Language Support

---



# Developer Notes

Before implementing any feature:

1. Define Domain Entity
2. Define Repository Contract
3. Create Use Cases
4. Implement Data Layer
5. Build Presentation Layer
6. Write Tests
7. Document Decisions

Follow this order strictly.

The Domain Layer is the source of truth.

If a feature cannot be cleanly represented in the Domain Layer, the feature design should be revisited before implementation.