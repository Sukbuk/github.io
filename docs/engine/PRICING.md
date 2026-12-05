# Pricing structure

> Status: **proposed**. Every number below is in `source/src/content/pricing.json` and is shown on the site
> with a "proposed pricing" notice until `status` is changed to `approved`. They are a reasoned starting
> point for a small, senior-led software and IT services practice, not market-tested rates.

## Principles

1. **Publish the number.** Buyers of professional services dread the discovery call that ends in "it depends".
   Prices, ranges and timelines are on the page, and the quote builder produces an itemised figure in minutes.
2. **Match the model to the buyer's uncertainty.**
   - Know exactly what you need: **fixed price**.
   - Know the goal but not the size: **scoped price** with visible drivers and an honest range.
   - Need ongoing capacity: **subscription**.
   - Need something unusual: **custom**, with a clear route to a conversation.
3. **Make risk cheap to take.** Discovery is credited against the build. Acceptance criteria are written
   before work starts. Four weeks of post-launch support are included.
4. **Show the arithmetic.** Every line of a quote says why it is there, so a buyer can defend it to finance.

## Packages

| Track | Package | Model | Price | Timeline | Notes |
| --- | --- | --- | --- | --- | --- |
| Advise | Discovery sprint | Fixed | $5,000 | 1-2 weeks | Fee credited in full if you build with us |
| Advise | Architecture review | Scoped | from $7,500 | 2+ weeks | $1,500 per system beyond 2 |
| Build | Launchpad | Scoped | from $15,000 | 6+ weeks | Integrations, roles, surfaces, data, compliance drivers |
| Build | Automation and integration | Scoped | from $22,000 | 8+ weeks | Systems, workflows, deployment, compliance |
| Build | Custom platform | Scoped | from $60,000 | 16+ weeks | Modules, integrations, tenancy, data, compliance |
| Run | Care essential | Subscription | $1,200 / month | 8 hours | 2 business day response |
| Run | Care growth | Subscription | $3,200 / month | 24 hours | Next business day; 4 hours for critical |
| Run | Care scale | Subscription | $7,500 / month | 60 hours | 1 hour for critical |
| Embed | Fractional technical lead | Subscription | $15,000 / month | 80 hours | Same business day |
| Embed | Embedded senior engineer | Subscription | $22,500 / month | 160 hours | Same business day |
| Embed | Strategic advisory | Custom | Quoted | n/a | For work that does not fit a package |
| Enable | Forma workshop | Fixed | $2,400 | 1 week | Coaching |
| Enable | APS enablement sprint | Fixed | $5,500 | 2-3 weeks | Coaching |
| Enable | Adoption sprint | Fixed | $7,500 | 4-5 weeks | Coaching |
| Enable | Enablement retainer | Subscription | $2,800 / month | 14 hours | Coaching |

Seven add-ons attach to the packages that make sense for them (security review $4,200, accessibility
audit $2,800, CI/CD $3,500, training and handover $2,400, documentation pack $1,800, analytics $3,200,
extended warranty $2,000).

## How a scoped price is built

```
subtotal   = base + sum(extra units x unit price) + sum(option prices)
x clarity    well defined 1.00 (range +/-8%) | some unknowns 1.20 (+/-15%) | exploratory 1.45 (+/-25%)
x urgency    flexible 0.95 (20% longer) | standard 1.00 | accelerated 1.20 (25% faster)
- prepay     5% when paying in full upfront
rounded to the nearest $50, then + add-ons
```

The expected price is the centre of a **range**, and the range widens as clarity drops. That is the honest
signal: an exploratory project really is less predictable, and a buyer who sees ±25% understands why a
discovery sprint is the first recommendation. Fixed packages ignore clarity and urgency.

Subscriptions apply a term discount (3 months 0%, 6 months 5%, 12 months 10%) and show overage rates for
hours beyond the plan.

## Why the numbers look like this

- **Blended rate: $175/hour** (`blendedRate`), used to translate any price into an approximate hours
  figure on the quote. The rate card behind it: principal architect $225, senior engineer $185,
  engineer $150, enablement coach $200, delivery manager $140.
- **Care plans reward commitment.** Effective rate falls as the plan grows ($150, $133, then $125 per
  included hour) and so does the overage rate ($185, $175, $160). Smaller clients pay a little more per
  hour for flexibility; larger ones get predictable capacity at a discount.
- **Embedded work is priced by hour of capacity**: about $188 per included hour for the fractional lead
  and $141 for the embedded engineer, so the more senior, part-time role carries the higher rate.
- **Discovery sprint at $5,000** is deliberately small: roughly 28 hours at the blended rate, enough to
  produce a real plan, small enough to approve without procurement.
- **Entry offers exist on both practices** (Discovery sprint, Forma workshop) so a first purchase never
  needs a large commitment.

## Guarantees

Written on the Pricing and Trust pages and carried into every proposal:

- Fixed price with written acceptance criteria; you pay when they pass.
- Discovery is credited in full against a build (`bundles` in `pricing.json`).
- Four weeks of post-launch defect support, extendable as an add-on.
- Quotes stay valid for 30 days (`validDays`).

## What a buyer sees

- **Pricing page:** every package with its model, price and timeline; how scope changes the number.
- **Quote builder:** choose a package, set drivers, clarity, urgency and payment; get an itemised
  breakdown, a range, a timeline with an estimated start (from `capacity.nextStart`), a shareable link
  and a printable summary. Submitting creates a scored lead.
- **ROI calculator:** illustrative payback maths from the buyer's own numbers. It is a thinking tool,
  not a promise.

## Changing the pricing

Edit `source/src/content/pricing.json`, run `npm run check:content` (it checks that the finder can recommend
every package, that finder answers and bundles refer to real packages and settings, and that add-ons and
drivers resolve), then `npm test`. Quote links encode a version prefix (`q1.`); unknown ids in an old link
fall back to defaults rather than failing.

When you are ready to publish, set `"status": "approved"`. The proposed-pricing notices disappear and
structured data starts to include prices.

## Before you launch

- Replace every number with your own costs, margin target and market research.
- Decide whether to publish scoped prices as "from" figures or only as ranges.
- Confirm how tax, currency and invoicing terms are described (the site assumes USD and no tax).
- Have the guarantees reviewed against your real contract template.
