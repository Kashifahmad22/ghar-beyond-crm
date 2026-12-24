# Ghar Beyond CRM: design

**Why.** Rates live in the owner's head and in vendor PDFs, so only he can quote. The CRM turns rate sheets into a searchable catalogue, and turns a few choices into a branded itinerary and invoice, without showing the actual rates to anyone else.

**Goals**
- Upload a rate sheet (PDF, photo, Excel, CSV); Gemini extracts hotels, vehicles, activities and packages; the owner reviews before anything is saved. Manual entry works too.
- Build a trip from dropdowns filtered by destination and grouped by area; one click builds the itinerary PDF.
- Invoice from an accepted quotation, in the same design, with GST and payments.
- Several agencies on one install, each with its own logo, colours, text, customers and numbering.

**Must never happen**
- An actual rate, a markup or a commission reaching the browser of someone who may not see it.
- A trip silently under-priced because a rate was missing.

**Who sees what**

| | Host owner | Host staff | Partner owner | Partner staff |
|---|---|---|---|---|
| Host's actual rates | yes | no | no | no |
| Host's hotel names | yes | yes | yes | yes |
| Marked-up price of host items | yes | no | yes (their cost) | no |
| Final price and GST | yes | yes | yes | yes |
| Another agency's customers | no | no | no | no |

**Pricing.** Per night/day: pick the rate whose season covers that date (narrowest season wins, undated is the fallback, none is an error). Unit rate + markup (flat Rs per unit, or %) = net. Sum + commission - discount = package price. GST on the package price, rounded to the rupee. For a partner, the host's markup is applied first, and the result is the partner's cost. All money is integer paise. A saved quotation keeps its price until it is saved again.

**GST.** Added only once the agency has entered a GSTIN, because an unregistered business may not charge it. Rate editable, default 5%. CGST+SGST in the same state, IGST otherwise.

**Approaches considered.** (1) Extend the website: rejected, it is static, public and must not be touched. (2) Spreadsheet plus templates: cannot hide rates. (3) Separate Next.js + Postgres app: chosen by the owner's developer.

**Our calls.** `@react-pdf/renderer`, so preview and download are the same file. Passwords set by the owner, no email dependency. An activity with no rate counts as included with the vehicle, and the owner is warned.

**Not included.** Online payment, WhatsApp sending, TCS on foreign packages, supplier booking.
