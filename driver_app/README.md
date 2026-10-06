# HireD Driver App

A Flutter-based cross-platform mobile application for drivers in the HireD ecosystem.

The application enables drivers to complete onboarding, receive assigned trips, manage trip execution, submit expenses, track earnings, and interact with HireD operations throughout the trip lifecycle.

The project follows Clean Architecture with a feature-first structure to ensure scalability, maintainability, testability, and developer productivity.

---

# Overview

HireD consists of four applications:

- Admin Portal
- B2B Partner Portal
- Driver Mobile App
- Backend API

This repository contains only the Driver Mobile App.

The Driver App communicates with the backend using:

- REST APIs
- WebSockets (real-time updates)

---

# Core Features

## Authentication

- Email & Password Authentication
- Google Authentication
- Phone Number Verification

## Driver Onboarding

- Operating Location
- Driving License Upload
- Aadhaar Upload
- PAN Upload
- PCC Upload
- Vehicle Information
- Admin Approval Flow

## Trip Management

- Assigned Trips
- Trip Details
- Selfie Verification
- Trip Start
- Trip Completion
- Google Maps Integration
- Calendar Integration

## Concerns & Support

- Pre-Trip Concerns
- Emergency Reporting
- Support Contact Access

## Expenses

- Expense Recording
- Receipt Uploads
- Expense History

## Availability

- Online / Offline Status
- Unavailable Dates

## Wallet

- Balance Tracking
- Wallet Transactions
- Trip Earnings

## Profile

- Profile Information
- Documents
- Vehicle Information
- Terms & Policies

---

# High-Level Flow

```text
Authentication
        ↓
Phone Verification
        ↓
Driver Onboarding
        ↓
Application Submission
        ↓
Admin Approval
        ↓
Trip Assignment
        ↓
Trip Execution
        ↓
Expense Submission
        ↓
OTP Verification
        ↓
Trip Completion
        ↓
Wallet Credit
```

---

# Architecture

The project follows Clean Architecture.

```text
Presentation Layer
        ↓
Domain Layer
        ↓
Data Layer
```

### Presentation

Responsible for:

- Screens
- Widgets
- User Interactions
- Local UI State

### Domain

Responsible for:

- Business Rules
- Entities
- Repository Contracts
- Use Cases

### Data

Responsible for:

- APIs
- DTOs
- Repository Implementations
- Local Storage
- WebSocket Integration

---

# State Management

The application uses multiple state management solutions based on scope.

## Riverpod

Used for:

- App-wide state
- Dependency Injection
- Authentication State
- User State
- Global Business State

## Bloc

Used for:

- Event-driven workflows
- Complex feature state management
- Multi-step business processes

Examples:

- Authentication
- Onboarding
- Trip Lifecycle

## Provider / GetX

Used for:

- Small localized state changes
- UI-only interactions
- Reducing unnecessary widget rebuilds

Examples:

- Form State
- Toggle States
- Screen-specific UI Actions

---

# Project Structure

```text
lib/
│
├── core/
├── config/
├── shared/
├── features/
└── main.dart
```

---

# Directory Overview

## core/

Application-wide utilities and reusable infrastructure.

Examples:

- Network
- Storage
- Services
- Constants
- Exceptions
- Extensions

---

## config/

Application configuration.

Examples:

- Routes
- Themes
- Environment Config
- App-Level Settings

---

## shared/

Reusable components that are not tied to a specific feature.

Examples:

- Shared Widgets
- Common Models
- Enums
- Helpers

---

## features/

Contains all business features.

Each feature should be independently understandable and maintainable.

Examples:

- Authentication
- Onboarding
- Trip Management
- Wallet
- Profile

---

# Features Structure

Every feature follows the same structure.

```text
feature/
│
├── data/
├── domain/
├── presentation/
└── di/
```

### data/

Handles external data sources and repository implementations.

### domain/

Contains business logic and use cases.

### presentation/

Contains UI, screens, widgets, and state management.

### di/

Dependency registration for the feature.

---

# Current Feature Modules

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

---

# Naming Conventions

## Folders

```text
snake_case
```

Example:

```text
trip_management
phone_verification
```

---

## Files

```text
snake_case
```

Example:

```text
trip_details_screen.dart
wallet_repository.dart
```

---

## Classes

```text
PascalCase
```

Example:

```dart
TripRepository
WalletScreen
StartTripUseCase
```

---

## Variables

```text
camelCase
```

Example:

```dart
driverId
walletBalance
tripAmount
```

---

# Real-Time Updates

WebSockets should be preferred for real-time updates instead of polling.

Examples:

- Driver Approval
- Trip Assignment
- Trip Updates
- Concern Updates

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

Priority should be given to:

- Use Cases
- Repository Implementations
- Critical Business Flows
- State Management

---

# Development Principles

- Keep business logic inside the Domain layer.
- Avoid placing business rules inside UI widgets.
- Features should remain independent.
- Follow the existing folder structure consistently.
- Prefer composition over tightly coupled modules.
- Write code that is easy for both developers and AI agents to understand.

---

# Future Documentation

Feature-specific documentation should be maintained inside the corresponding feature folders.

Examples:

```text
features/
└── onboarding/
    ├── README.md
    └── docs/

features/
└── trip_management/
    ├── README.md
    └── docs/
```

The root README should remain concise and focused on the overall project structure and architecture.