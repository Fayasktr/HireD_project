# Platform Staff — Work Type Templates API

Manages reusable "Other Works" / custom trip category templates with dynamic driver checklists, OTP requirements, and yard rules.

- **Base Path:** `/api/v1/staff/work-type-templates`

---

## Endpoints

### `GET /api/v1/staff/work-type-templates`
Lists all work type templates (active and inactive).
- **Auth:** Staff JWT (`ALL` staff roles)

### `POST /api/v1/staff/work-type-templates`
Creates a new work type template.
- **Auth:** Staff JWT (`SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD`)
- **Request Body:**
```json
{
  "name": "Yard Shunting",
  "description": "Internal yard vehicle repositioning",
  "checklistItems": [
    { "id": "chk-1", "label": "Inspect tyres & mirrors", "required": true }
  ],
  "otpRequired": false,
  "yardRuleRequired": true
}
```

### `PUT /api/v1/staff/work-type-templates/{id}`
Updates an existing work type template (`id` = template UUID).
- **Auth:** Staff JWT (`SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD`)

### `PATCH /api/v1/staff/work-type-templates/{id}/status`
Activates or deactivates a work type template.
- **Auth:** Staff JWT (`SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD`)
- **Request Body:**
```json
{
  "isActive": false
}
```
