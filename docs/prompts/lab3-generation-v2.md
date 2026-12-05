Generate a synthetic listing catalog from these fictional source notes.

Return only one JSON object matching the supplied schema.
Do not include Markdown fences, explanations, or additional fields.
Set synthetic to true and as_of_date to "2026-12-03".
Generate exactly five properties with unique UUIDs.
Use numeric USD sale prices, not formatted strings.

All addresses and businesses below are fictional classroom examples.
Do not search for real listings or add personal information.

Property source notes:
1. 125 Fictional Maple Street, Los Angeles, CA, US, ZIP 90001.
   Price 725000; 3 bedrooms; 2 bathrooms; 1450 square feet.
   Amenities: parking, yard.
2. 240 Fictional Oak Avenue, Pasadena, CA, US, ZIP 91101.
   Price 650000; 2 bedrooms; 1 bathroom; 1100 square feet.
   Amenities: air_conditioning, balcony.
3. 380 Fictional Cedar Lane, Long Beach, CA, US, ZIP 90802.
   Price 890000; 4 bedrooms; 3 bathrooms; 2100 square feet.
   Amenities: parking, in_unit_laundry, yard.
4. 410 Fictional Willow Court, Los Angeles, CA, US, ZIP 90001.
   Price 420000; 0 bedrooms; 1 bathroom; 550 square feet.
   Amenities: air_conditioning.
5. 525 Fictional Birch Way, Pasadena, CA, US, ZIP 91101.
   Price 780000; 3 bedrooms; 2.5 bathrooms; 1650 square feet.
   Amenities: parking, balcony.

Sponsor source notes:
- Fictional Maple Coffee: GOLD, APPROVED, ZIP 90001,
  https://example.com/maple-coffee
- Fictional Oak Books: SILVER, APPROVED, ZIP 91101,
  https://example.com/oak-books
Both campaigns start 2026-01-01 and end 2026-12-31.
Give each sponsor a unique UUID and define each only once in sponsors.

PropertySponsor relationships:
- Property 1 links to Maple Coffee: distance_miles 1.2, impressions 0.
- Property 4 links to Maple Coffee: distance_miles 0.8, impressions 0.
- Property 2 links to Oak Books: distance_miles 0.5, impressions 0.
- Property 5 links to Oak Books: distance_miles 1.0, impressions 0.
- Property 3 has an empty local_sponsors array.
Use the matching sponsor UUID in every reference.
Do not repeat amenities.

Additional business-rule clarifications:
- Exactly five properties is an experiment requirement.
- Property IDs and sponsor IDs must each be unique.
- Each property/sponsor pair may appear only once.
- Every sponsor reference must resolve to the sponsors catalog.
- Amenities must not repeat; an empty amenities array is permitted.
- Empty local_sponsors arrays are permitted.
- Campaign start_date must be on or before end_date.
- Pending, rejected, expired, or future sponsors can be valid catalog
  data, but are not eligible for display on the as_of_date.
- Zero values are permitted by this classroom contract.
- Bathrooms use half-unit increments; quarter-baths are excluded.
- ZIP validation checks five-digit syntax, not geographic accuracy.
- Preserve all supplied source facts.

Required JSON Schema:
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
