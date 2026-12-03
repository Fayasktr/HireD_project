# HireD Platform Documentation

## Start here

- [Developer setup](./developer-guide.md) covers local services and configuration.
- [Development seed data](./development-seed.md) lists the fixtures available for local development.
- [Database migrations](./developer-migration-notes.md) covers how to change the schema safely.

## Documentation by topic

| Topic | Start here |
| --- | --- |
| API reference | [OpenAPI, Swagger, and endpoint guides](./api/README.md) |
| Architecture | [System architecture and diagrams](./architecture/README.md) |
| Audits | [API contract review](./audits/api-contract-review.md), [documentation audit retest](./audits/documentation-audit.md), and [accounts and finance Phase 2 audit](./audits/accounts-finance-phase-2.md) |
| Business rules | [Operational rules and use cases](./business-rules/business-rules-and-use-cases.md) and [approvals SLA](./business-rules/approvals-sla.md) |
| CI/CD | [Delivery pipeline and runbooks](./ci-cd/README.md) |
| Cost optimization | [Cloud deployment and cost optimization](./cost-optimization/cloud-deployment-and-cost-optimization.md) |
| Database | [Current Prisma schema and design snapshots](./database/README.md) |
| Load testing | [k6 smoke proof of concept](./poc/k6-api-smoke-testing.md) and [load and stress test report](./load-testing/README.md) |
| Proofs of concept | [Technology evaluations](./poc/README.md) |
| Standards | [Naming conventions](./standards/naming-conventions.md) and [engineering standards](./standards/README.md) |
| System design | [System design overview](./system-design/README.md) |
| Testing | [Test suites and how to run them](./testing/testing-strategy.md) |
| User guides | [Dispatcher, company, and driver handover manual](./user-guides/user-guidance-and-handover-manual.md) |
| User stories | [Epics, acceptance criteria, and story traceability](./user-stories/README.md) |
| Workflows | [Operational workflows](./workflows/README.md) and [operations executive guide](./operations-executive.md) |

See the [performance audit](./performance-audit.md) for its dated findings and supporting evidence.

## Validate the documentation

From the repository root, run the following with Node.js 22.19 or newer.

```sh
npm --prefix docs ci
npm --prefix docs test
```

The checks validate OpenAPI syntax and references, compare the JSON and YAML contracts, and check local Markdown links, section anchors, and navigation from this index. See [API maintenance](./api/README.md#7-maintaining-the-api-reference) for the YAML export and Swagger preview.
