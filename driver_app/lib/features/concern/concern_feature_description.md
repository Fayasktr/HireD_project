# Concern Feature

## Overview

The Concern feature allows drivers to notify HireD about issues related to a trip.

The feature supports two concern types:

1. Pre-Trip Concern
2. Emergency Concern

Although they serve different purposes, they belong to the same feature because both represent a driver reporting an issue related to a trip.

---

# Goal

Provide a structured way for drivers to report issues without requiring administrators to manually collect information through phone calls.

Benefits:

- Faster issue reporting
- Standardized concern information
- Better operational visibility
- Historical concern tracking
- Administrative decision making

---

# Concern Types

## Pre-Trip Concern

Used before a trip begins.

Purpose:

Notify HireD that the driver may not be able to perform the assigned trip.

Important:

Submitting a concern does NOT automatically cancel the trip.

The administrator reviews the concern and decides whether:

- Reassign the trip
- Keep the driver assigned

Until a decision is made, the driver remains assigned to the trip.

---

### Supported Reasons

- Schedule Conflict
- Family Emergency
- Vehicle Issue
- Unable To Reach Pickup Location
- Other

---

### Flow

```text
Assigned Trip
      ↓
Open Trip Details
      ↓
Raise Concern
      ↓
Select Reason
      ↓
Add Description
      ↓
Submit Concern
      ↓
Concern Created
      ↓
Success Screen
```

---

## Emergency Concern

Used while a trip is actively in progress.

Purpose:

Provide immediate visibility into serious operational issues occurring during a trip.

Emergency concerns are informational and operational.

They help:

- Administrators
- Operations Teams
- Support Teams

understand situations occurring during trip execution.

---

### Supported Reasons

- Accident
- Flat Tire
- Vehicle Breakdown
- Medical Emergency
- Police Issue
- Other

---

### Location Requirements

When an emergency concern is submitted:

Capture:

- Latitude
- Longitude
- Timestamp

The location should be sent together with the concern.

Purpose:

- Operational review
- Incident investigation
- Audit trail

Location collection must never block concern submission.

If location retrieval fails:

```text
Concern Submission
        ↓
Location Unavailable
        ↓
Submit Without Location
```

---

### Flow

```text
Trip Started
      ↓
Driver Reports Emergency
      ↓
Select Reason
      ↓
Describe Problem
      ↓
Capture Location
      ↓
Submit Emergency
      ↓
Success Screen
```

---

# Shared Success Screen

Both concern types use the same success screen.

Purpose:

Reduce duplicate UI implementation.

---

## Success State

Display:

```text
Concern Sent

HireD will review the concern.
```

Actions:

```text
Done

Contact Support
```

---

# Support Action

The Contact Support button should be available on the success screen for BOTH concern types.

Reason:

Not every urgent situation should wait for admin review.

Some situations require immediate communication.

Examples:

- Flat Tire
- Accident
- Medical Emergency
- Vehicle Failure
- Schedule Clarification

---

## Flow

```text
Concern Submitted
      ↓
Success Screen
      ↓
Contact Support
      ↓
Phone Dialer Opens
```

The support phone number should be configurable from backend settings or app configuration.

---

# User Experience Rules

## Rule 1

A reason must always be selected.

---

## Rule 2

Description is required.

Minimum:

```text
10 characters
```

Maximum:

```text
300 characters
```

---

## Rule 3

The concern should always remain tied to a specific trip.

A concern cannot exist independently.

---

## Rule 4

Submitting a concern does not remove the trip assignment.

Only administrators can decide the outcome.

---

# API Contract

These contracts can be used for frontend development with fake APIs.

---

# Create Concern

## Endpoint

```http
POST /concerns
```

---

## Request

```json
{
  "tripId": "TRIP-1024",
  "type": "PRE_TRIP",
  "reason": "VEHICLE_ISSUE",
  "description": "Vehicle is not starting properly."
}
```

---

## Emergency Request

```json
{
  "tripId": "TRIP-1024",
  "type": "EMERGENCY",
  "reason": "FLAT_TIRE",
  "description": "Rear tire punctured.",
  "location": {
    "latitude": 9.9816,
    "longitude": 76.2999
  }
}
```

---

## Success Response

```json
{
  "success": true,
  "message": "Concern created successfully",
  "concernId": "CON-001",
  "status": "PENDING_REVIEW"
}
```

---

## Validation Error

```json
{
  "success": false,
  "message": "Invalid concern data"
}
```

---

# Get Concern History

## Endpoint

```http
GET /concerns
```

---

## Response

```json
[
  {
    "id": "CON-001",
    "tripId": "TRIP-1024",
    "type": "PRE_TRIP",
    "reason": "VEHICLE_ISSUE",
    "status": "PENDING_REVIEW",
    "createdAt": "2026-10-05T10:00:00Z"
  }
]
```

---

# Concern Status

Possible statuses:

```text
PENDING_REVIEW
APPROVED
REJECTED
```

---

# Clean Architecture Structure

```text
concerns/
│
├── data/
│
├── domain/
│
├── presentation/
│
└── providers/
```

---

# Data Layer

Responsible for:

- API communication
- DTOs
- Repository implementation

```text
data/
│
├── datasource/
│   └── concern_remote_datasource.dart
│
├── dto/
│   ├── concern_request_dto.dart
│   └── concern_response_dto.dart
│
└── repository/
    └── concern_repository_impl.dart
```

---

# Domain Layer

Responsible for:

- Entities
- Repository Contracts
- Use Cases

```text
domain/
│
├── entities/
│   └── concern.dart
│
├── repositories/
│   └── concern_repository.dart
│
└── usecases/
    ├── create_concern.dart
    ├── create_emergency_concern.dart
    └── get_concern_history.dart
```

---

# Presentation Layer

Responsible for:

- Screens
- Widgets
- State management

```text
presentation/
│
├── screens/
│   ├── pre_trip_concern_screen.dart
│   ├── emergency_concern_screen.dart
│   └── concern_success_screen.dart
│
├── widgets/
│   ├── concern_reason_selector.dart
│   ├── concern_description_field.dart
│   ├── concern_trip_summary_card.dart
│   └── concern_support_button.dart
│
└── bloc/
    └── concern_bloc.dart
```

---

# Entity Example

```dart
class Concern {
  final String id;
  final String tripId;
  final ConcernType type;
  final String reason;
  final String description;
  final ConcernStatus status;
}
```

---

# Development Phases

## Phase 1 - UI

Goal:

Build all screens and widgets.

Includes:

- Pre-trip concern screen
- Emergency concern screen
- Success screen
- All reusable widgets

No business logic.

No API integration.

---

## Phase 2 - Tests

Goal:

Write failing tests before implementation.

Includes:

### Unit Tests

- Create Concern
- Create Emergency Concern
- Validation Rules

### Widget Tests

- Reason selection
- Description input
- Submit button states
- Success screen rendering

All tests should initially fail.

---

## Phase 3 - Implementation

Goal:

Implement code until all tests pass.

Includes:

- Bloc implementation
- Repository implementation
- Fake API integration
- Location capture
- Success handling

No refactoring focus yet.

Only pass tests.

---

## Phase 4 - Cleanup

Goal:

Improve maintainability.

Includes:

- Remove duplication
- Refactor widgets
- Improve naming
- Improve test readability
- Simplify state management

Behavior must remain unchanged.

---

# Out Of Scope

Current version does not include:

- Concern attachments
- Image uploads
- Video uploads
- Voice recordings
- Real-time concern chat
- Concern editing after submission
- Concern deletion

These may be future enhancements.