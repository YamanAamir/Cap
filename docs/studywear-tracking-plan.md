# Studywear configurator – tracking plan (draft)

Configurator: democloth.studentlife.dk
Status: draft for agreement. Nothing below is live yet.

## How the configurator works today

- Students join through their class link and log in. Their school, education type, class and graduation year are already stored on their account.
- In the configurator they choose a garment (T-shirt, sweatshirt, hoodie, zip hoodie, sweatpants or shorts), then colour, size and print colour.
- For the back print they either pick a design from the library (by study-trip country) or upload their own. They can also add classmates' names.
- They send the request, place the order and pay with Stripe (full or partial payment).
- There is no cookie banner and no tracking on the configurator today.

## What we will measure

Nothing is measured before the visitor accepts cookies. We use the same cookie banner and the same visitor ID as the graduation cap configurator, so one person is recognised across both.

| Step | What we record |
|---|---|
| Entry | Configurator opened; where the visitor came from (ad, class link, studentlife.dk, other) |
| Garment | Which garment they pick |
| Choices | Colour, size and print colour changed; back print from the library (which country) or their own upload; classmates' names added (yes/no only, never the names) |
| Progress | Started, design finished, request sent |
| Purchase | Order placed, payment completed (full or partial). Payments are confirmed by our server, not the browser |
| Return visits | How many separate days the visitor came back to the configurator |
| Profile | Education type, school and graduation year, taken from the student's account |
| Combined interest | Studywear only, or studywear and graduation caps |

Meta and Google receive the same steps as for caps (product view, customising, checkout, purchase), so ads can be optimised on studywear sales too.

## Audiences

| Audience | Rule (proposed) |
|---|---|
| Started, not finished | Opened the configurator, no finished design within 3 days |
| Finished, not bought | Request sent, no payment within 7 days |
| Caps bought, no studywear | Bought a graduation cap, never opened the studywear configurator |
| High-interest studywear | 3 or more visits on different days, or a finished design |
| Study-trip country | Picked a back print for a given country (e.g. Italy), for destination-themed ads |

People leave an audience automatically when it no longer applies, for example after paying.

## Privacy

- Tracking starts only after the visitor accepts cookies, and stops and is removed if they withdraw consent.
- We never send names, uploaded designs or classmates' names to Meta or Google.
- Email and phone are sent to Meta and Google only in hashed form, and only with marketing consent.

## What we need from you

1. Confirm or change the list above.
2. Confirm the six garments are the full range.
3. Confirm the high-interest rule (3+ visits or a finished design).
4. Choose which audiences you want.
5. Confirm the configurator should show the same cookie banner as the graduation cap configurator.
