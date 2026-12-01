# Vehicle Change Parent + Child Legs (Driver)

Canonical API contract: [`backend/docs/api/driver-trip-vehicle-change-legs.md`](../../../backend/docs/api/driver-trip-vehicle-change-legs.md).

Summary for the Flutter driver app:

1. List shows the **parent** exchange trip with nested `legs`.
2. Start / expenses / close call the **active leg** id (same payloads as delivery).
3. After Leg 1 close, stay on details and start Leg 2; after Leg 2 close, parent completes and payout credits once.
