# HireD API contract review

December 3, 2026 · `docs/documentation-audit-fixes` · Backend source at `fc396a8c`

The OpenAPI inventory now matches this branch's mounted routes. Some operations still need more detailed request or response schemas. Use this review to distinguish endpoint coverage from payload verification.

## Route and schema findings

| Check | Before | After |
| --- | --- | --- |
| Registered methods and paths | 377 documented operations. Nine were missing, and the staff company-split operation had no mounted route. | 385 distinct operations across 327 OpenAPI paths. Every mounted method and path matches, including two trip closure link operations that depend on deployment configuration. |
| Generic JSON request schemas | 92 operations used a bare object schema. | 54 still use a bare object schema. Request bodies were also added where a mounted validator existed and OpenAPI omitted the body. |
| Generic HTTP 200 JSON response schemas | 189 operations used a bare object schema. | 181 still use a bare object schema. Public regions, driver auth, and selected staff responses now describe their verified fields. |
| Operation summaries | 187 summaries repeated the HTTP method and path. | 55 still do. The other summaries describe the operation using its registered handler or manually verified behavior. |
| JSON, YAML, and Swagger | All artifacts agreed, even where they described the wrong contract. | JSON and generated YAML agree. Swagger serves the canonical JSON. |

The nine additions cover staff notification devices, cancellation after a trip attempt, statement adjustments and bank payments, driver work activity and its two aliases, and the revenue summary. Mounted validators supplied fields for 53 request bodies and query parameters for 41 operations. The [staff API guides](../api/platform/README.md) link the corresponding workflows.

## Verification

- Constructed the Express app with test configuration and inspected registered route layers. Compared each HTTP method and path, normalizing Express `:parameter` and OpenAPI `{parameter}` notation. The inventory contains 383 operations with the email closure link feature disabled and 385 with it enabled. [Backend route assembly](../../backend/src/app.ts)
- Compared 16 valid and invalid driver auth and company password request examples with the backend validators and the OpenAPI schemas. [Driver auth guide](../api/driver/auth.md) · [Company auth guide](../api/company/auth.md)
- Checked seven local HTTP responses against OpenAPI, covering health, successful and invalid regions queries, public support contacts, and unauthenticated profile requests for staff, company, and driver users. [Public API guide](../api/public/README.md)
- Validated the published specification and 1,445 local links. All 101 Markdown pages are reachable from the docs hub. Chrome rendered Swagger with external host resolution disabled. The format review used OpenAPI 3.0.3 rules for operation identifiers, parameters, schemas, and response media types. [Documentation checks](../README.md#validate-the-documentation) · [OpenAPI specification](https://spec.openapis.org/oas/v3.0.3) · [Swagger response guidance](https://swagger.io/docs/specification/v3_0/describing-responses/)

## Coverage limits

Generic schemas establish the body format and leave fields unspecified for client generation. Authorization rules, state transitions, validation refinements, and response examples require individual verification. Live checks used read-only requests to the local API. Swagger lists that local origin. Hosted API URLs should come from the environment's deployment configuration.
