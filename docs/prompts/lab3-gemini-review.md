Review this proposed data contract for a fictional neighborhood
property-listing application. Do not rewrite the application or claim
that you ran any tests.

Requirements and proposed assumptions:
- Property cards and detail pages need UUID property_id, address fields,
  numeric price, bedrooms, bathrooms, square_feet, amenities, zip_code,
  and local_sponsors.
- Prices represent USD sale amounts, not monthly rent.
- Addresses are US addresses with five-digit ZIP strings.
- Property and Sponsor are separate entities.
- local_sponsors contains PropertySponsor links with sponsor_id,
  distance_miles, and impressions; property_id comes from the parent.
- Sponsor records contain name, tier, approval status, HTTPS destination,
  target ZIP, and campaign dates. This lab assumes one campaign per sponsor.
- Amenities use controlled values rather than unrestricted text.
- Unknown object fields must be rejected.
- Raw model output must be preserved without silent correction.
- A separate business validator checks unique IDs, duplicate amenities,
  unique property/sponsor pairs, sponsor references, and date ordering.
- The generation experiment will request exactly five properties.

Please:
1. Identify ambiguous business rules before proposing changes.
2. Identify normalization problems and explain Property/Sponsor/
   PropertySponsor keys and relationships.
3. Compare free-text amenities, controlled values, and a join table.
4. Distinguish structural JSON Schema checks from business checks
   and facts that cannot be verified from JSON alone.
5. Give one valid property example and four intentionally invalid
   variants: missing ID, negative price, bad ZIP, unknown field.
   Explain the expected rejection for each.
6. Recommend focused changes, distinguishing necessary corrections
   from optional future extensions.

All examples must be fictional. Include no personal information,
credentials, real client records, or invented test results.

Proposed JSON Schema:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "synthetic": {
      "type": "boolean",
      "const": true
    },
    "as_of_date": {
      "type": "string",
      "format": "date",
      "pattern": "^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"
    },
    "properties": {
      "minItems": 1,
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "property_id": {
            "type": "string",
            "format": "uuid",
            "pattern": "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$"
          },
          "address": {
            "type": "object",
            "properties": {
              "street": {
                "type": "string",
                "minLength": 1,
                "maxLength": 200,
                "pattern": "\\S"
              },
              "city": {
                "type": "string",
                "minLength": 1,
                "maxLength": 200,
                "pattern": "\\S"
              },
              "state": {
                "type": "string",
                "enum": [
                  "AL",
                  "AK",
                  "AZ",
                  "AR",
                  "CA",
                  "CO",
                  "CT",
                  "DE",
                  "FL",
                  "GA",
                  "HI",
                  "ID",
                  "IL",
                  "IN",
                  "IA",
                  "KS",
                  "KY",
                  "LA",
                  "ME",
                  "MD",
                  "MA",
                  "MI",
                  "MN",
                  "MS",
                  "MO",
                  "MT",
                  "NE",
                  "NV",
                  "NH",
                  "NJ",
                  "NM",
                  "NY",
                  "NC",
                  "ND",
                  "OH",
                  "OK",
                  "OR",
                  "PA",
                  "RI",
                  "SC",
                  "SD",
                  "TN",
                  "TX",
                  "UT",
                  "VT",
                  "VA",
                  "WA",
                  "WV",
                  "WI",
                  "WY",
                  "DC"
                ]
              },
              "country": {
                "type": "string",
                "const": "US"
              }
            },
            "required": [
              "street",
              "city",
              "state",
              "country"
            ],
            "additionalProperties": false
          },
          "price": {
            "type": "number",
            "minimum": 0,
            "multipleOf": 0.01
          },
          "bedrooms": {
            "type": "integer",
            "minimum": 0,
            "maximum": 9007199254740991
          },
          "bathrooms": {
            "type": "number",
            "minimum": 0,
            "multipleOf": 0.5
          },
          "square_feet": {
            "type": "integer",
            "minimum": 0,
            "maximum": 9007199254740991
          },
          "amenities": {
            "maxItems": 6,
            "type": "array",
            "items": {
              "type": "string",
              "enum": [
                "parking",
                "air_conditioning",
                "in_unit_laundry",
                "balcony",
                "yard",
                "pool"
              ]
            }
          },
          "zip_code": {
            "type": "string",
            "pattern": "^\\d{5}$"
          },
          "local_sponsors": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "sponsor_id": {
                  "type": "string",
                  "format": "uuid",
                  "pattern": "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$"
                },
                "distance_miles": {
                  "type": "number",
                  "minimum": 0
                },
                "impressions": {
                  "type": "integer",
                  "minimum": 0,
                  "maximum": 9007199254740991
                }
              },
              "required": [
                "sponsor_id",
                "distance_miles",
                "impressions"
              ],
              "additionalProperties": false
            }
          }
        },
        "required": [
          "property_id",
          "address",
          "price",
          "bedrooms",
          "bathrooms",
          "square_feet",
          "amenities",
          "zip_code",
          "local_sponsors"
        ],
        "additionalProperties": false
      }
    },
    "sponsors": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "sponsor_id": {
            "type": "string",
            "format": "uuid",
            "pattern": "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$"
          },
          "name": {
            "type": "string",
            "minLength": 1,
            "maxLength": 200,
            "pattern": "\\S"
          },
          "tier": {
            "type": "string",
            "enum": [
              "SILVER",
              "GOLD",
              "PLATINUM"
            ]
          },
          "status": {
            "type": "string",
            "enum": [
              "PENDING",
              "APPROVED",
              "REJECTED"
            ]
          },
          "destination_url": {
            "type": "string",
            "pattern": "^https:\\/\\/"
          },
          "zip_code": {
            "type": "string",
            "pattern": "^\\d{5}$"
          },
          "start_date": {
            "type": "string",
            "format": "date",
            "pattern": "^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"
          },
          "end_date": {
            "type": "string",
            "format": "date",
            "pattern": "^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"
          }
        },
        "required": [
          "sponsor_id",
          "name",
          "tier",
          "status",
          "destination_url",
          "zip_code",
          "start_date",
          "end_date"
        ],
        "additionalProperties": false
      }
    }
  },
  "required": [
    "synthetic",
    "as_of_date",
    "properties",
    "sponsors"
  ],
  "additionalProperties": false,
  "title": "Synthetic neighborhood listing catalog"
}
```
