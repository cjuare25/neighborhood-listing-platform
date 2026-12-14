# Lab 5 Entity Relationships

```mermaid
erDiagram
    profiles ||--o{ properties : owns
    properties ||--o{ property_sponsors : has
    sponsors ||--o{ property_sponsors : appears_in
    properties ||--o{ inquiries : receives
    profiles {
        uuid id PK
        text role
    }
    properties {
        uuid id PK
        uuid owner_id FK
        text address
        numeric price
        text status
        timestamptz created_at
        timestamptz updated_at
    }
    sponsors {
        uuid id PK
        text name
        text tier
        boolean active_status
    }
    property_sponsors {
        uuid property_id PK,FK
        uuid sponsor_id PK,FK
    }
    inquiries {
        uuid id PK
        uuid property_id FK
        text inquirer_email
        text message
        timestamptz created_at
    }
```

## Deletion behavior

- profiles.id references auth.users.id with CASCADE.
- properties.owner_id references profiles.id with RESTRICT:
  owned properties must be handled before removing the owner.
- Deleting properties or sponsors cascades their junction rows.
- Deleting a property also deletes its inquiries.
- Deleting a sponsor does not delete properties.
- updated_at is added by the proposed Lab 5 migration.
- This diagram describes the Supabase UUID schema, not Docker integer IDs.
