# Availability Feature

## Purpose

The Availability feature allows drivers to inform HireD about dates when they are unavailable for trip assignments.

Administrators should avoid assigning trips on unavailable dates.

This feature is intended for future planning and scheduling.

It is not designed for real-time location tracking or online presence management.

---

# Responsibilities

The Availability feature is responsible for:

- Viewing availability calendar
- Viewing unavailable dates
- Marking dates as unavailable
- Removing unavailable dates
- Viewing assigned trip dates
- Saving availability changes

The Availability feature is not responsible for:

- Trip assignment
- Driver activation
- Calendar notifications
- Trip execution

---

# User Flow

```text
Open Availability Screen
        ↓
View Calendar
        ↓
Select One Or More Dates
        ↓
Mark As Unavailable
        ↓
Review Selected Dates
        ↓
Save Changes
        ↓
Backend Updated
```

---

# Calendar States

Each calendar day can have one of the following states.

## Normal

No styling.

Meaning:

No trip assigned and no unavailability marked.

---

## Today

Highlighted with a border.

Purpose:

Help the driver understand the current date.

---

## Unavailable

Highlighted with unavailable styling.

Meaning:

Driver has marked the date as unavailable.

---

## Trip Assigned

Highlighted with trip styling.

Meaning:

An assigned trip already exists for the date.

This information comes from Trip Management.

---

# Supported Actions

## Add Unavailable Date

The driver can:

- Tap a single day
- Tap multiple days
- Tap multiple unrelated dates

Example:

```text
14 Oct
15 Oct
21 Oct
```

---

## Remove Unavailable Date

The driver can remove an unavailable date by:

- Selecting the date again
- Removing it from the selected dates list

---

## Save Changes

Changes should not be sent immediately.

Instead:

```text
Select Dates
        ↓
Modify Selection
        ↓
Save
```

Benefits:

- Fewer API requests
- Better user experience
- Easier rollback

---

## Discard Changes

The driver can restore the previously saved state.

This should remove any unsaved modifications.

---

# Business Rules

## Rule 1

Past dates cannot be marked unavailable.

---

## Rule 2

A date with an assigned trip cannot be marked unavailable.

The UI should prevent selection.

---

## Rule 3

Multiple unrelated dates are allowed.

Example:

```text
14 Oct
18 Oct
27 Oct
```

---

## Rule 4

Date ranges are optional.

The system stores dates individually.

Example:

```text
14 Oct
15 Oct
16 Oct
```

instead of:

```text
14 Oct - 16 Oct
```

This provides more flexibility.

---

# Data Structure

Example:

```json
{
  "driverId": "DRV-001",
  "unavailableDates": [
    "2026-10-14",
    "2026-10-15",
    "2026-10-21"
  ]
}
```

---

# Dependencies

This feature may read information from:

## Trip Management

Used to identify dates that already contain assigned trips.

Availability should display those dates separately.

No direct dependency on Trip Management implementation should exist.

Only trip date data should be consumed.

---

# Clean Architecture Structure

```text
availability/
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

- Availability API calls
- DTOs
- Repository implementations

Example:

```text
data/
│
├── datasource/
│   └── availability_remote_datasource.dart
│
├── dto/
│   └── availability_dto.dart
│
└── repository/
    └── availability_repository_impl.dart
```

---

# Domain Layer

Responsible for business logic.

```text
domain/
│
├── entities/
│   └── availability.dart
│
├── repositories/
│   └── availability_repository.dart
│
└── usecases/
    ├── get_availability.dart
    ├── save_availability.dart
    └── remove_unavailable_date.dart
```

---

# Presentation Layer

Responsible for UI.

```text
presentation/
│
├── screens/
│   └── availability_screen.dart
│
├── widgets/
│   ├── availability_calendar.dart
│   ├── selected_date_chip.dart
│   ├── availability_legend.dart
│   └── availability_footer.dart
│
└── bloc/
    └── availability_bloc.dart
```

---

# Suggested Future Enhancements

Possible future improvements:

- Date range selection
- Half day availability
- Reason for unavailability
- Recurring unavailability
- Calendar sync
- Availability notifications

These are not part of the current scope.