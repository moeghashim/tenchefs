---
"@ai-hero/cookout": minor
---

The CLI prints every time in your machine's timezone, with its offset, instead of UTC: `2027-01-02T09:18:00.000+01:00` in JSON and `2027-01-02 09:18 +01:00` in text. Set `TZ` to pick another zone. JSON times are still ISO 8601, so a script that parses them as dates works as before; one that compares them as strings or expects a `Z` doesn't.
