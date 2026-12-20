# Lab 7 AI review decisions

## Useful Gemini feedback

- All three ChatGPT drafts remain faithful to the fictional name, offer,
  and demonstration status.
- The short blurbs omit the address and dates. The implemented UI displays
  those facts separately beside the approved copy.

## Corrections identified by ChatGPT

- Gemini reported character counts of 110, 111, and 110.
  Programmatic counts are 113, 118, and 113.
- Reject “through Jan 1, 2028”: the offer expires at
  2028-01-01T00:00:00.000Z, exclusive.
- Do not adopt abbreviated end-date wording without the exact UTC boundary.
- The existing publication tests already verify exclusion at the exact end
  instant. The UI also displays the exclusive UTC end timestamp.

## Proposed selection

Retain chatgpt-1, subject to human review:
Echo Demo Coffee: 10% off drip coffee. Fictional classroom offer.

Human approval is recorded in ../reviews/human-approval-v1.json. ChatGPT variant 1 was selected.
Gemini's model version was not recorded.
