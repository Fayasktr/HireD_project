# Documentation audit retest

December 3, 2026 · `docs/documentation-audit-fixes` · Base `origin/develop` at `fc396a8c`

The documentation checks pass on this branch. The preceding audit also inspected older checkouts. The before values below come from the fresh develop checkout used for these fixes.

The [API contract review](./api-contract-review.md) records the later comparison against the mounted backend routes and payload checks.

| Check | Before | Retest |
| --- | --- | --- |
| Published OpenAPI | 377 operations in each format, with 16 JSON/YAML value differences | 377 operations across 320 paths. JSON and generated YAML match. Swagger loads the canonical JSON. |
| OpenAPI references and security | 19 unresolved references and 6 operations naming an undefined security scheme | Full OpenAPI validation passed. Zero unresolved references or undefined security schemes. |
| Trip closure | Four-digit schema and example with a six-digit workflow | The schema and guide describe the backend's six-digit OTP, including staged closure and trips that can close without a code. |
| Swagger preview | Initialization failed with the CDN unavailable | Chrome rendered the preview with external host resolution disabled. The preview served its specification, scripts, and stylesheet from localhost. |
| Markdown links and anchors | 28 broken local links | Zero broken local links or anchors and zero machine-specific links. |
| Documentation hub | 93 of 98 pages reachable | Every Markdown page is reachable from the hub, including this retest. |
| Repeated content | Manual API inventory, copied Swagger payload, and competing database counts | The viewer and inventory use one API source. Surface guides hold usage details, and the database hub identifies its October 2026 design snapshot and links to the current schema. |

Run the [documentation checks](../README.md#validate-the-documentation) before merging API or navigation updates. The [API guide](../api/README.md) explains how to regenerate the YAML and open the local preview.

Verification covered documentation artifacts and the local viewer. Live requests, full route-to-code parity, external URLs, and Mermaid rendering were outside the retest. The validator runs through the docs package. CI workflow integration requires a change outside `docs/`.
