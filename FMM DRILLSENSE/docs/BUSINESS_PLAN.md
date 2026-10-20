# FMM DrillSense: business and monetization plan

All numbers are starting hypotheses to validate with pilot customers. Edit prices in `billing_plans` (database) and `src/lib/plans.js` together.

## 1. What you are selling
Upstream drilling decision support for engineers: live monitoring, kick/loss/stuck-pipe risk triage, well-control reference, hydraulics and well-control calculators, historical analytics, and a decision-learning record (recommendation → human decision → intervention → verified outcome). The record is the long-term moat: it becomes a customer's own drilling knowledge base and is costly to leave.

## 2. Who pays
| Segment | Buyer | Why they pay | Plan |
|---|---|---|---|
| Independent operators, small E&Ps | Drilling manager | Visibility without a six-figure platform | Professional / Team |
| Drilling and mud-logging contractors | Operations manager | Differentiated service to operators | Team / Enterprise |
| National oil companies, majors | Procurement, digital team | Standardised monitoring across assets | Enterprise |
| Universities, training centres | Department | Teaching well control | Discounted Pilot extension (manual) |

## 3. Pricing (live in the app)
| Plan | Price | Limits | Purpose |
|---|---|---|---|
| Pilot | Free, 14 days | 3 wells, 5 users | Remove risk; capture the lead |
| Professional | $499 / month | 10 wells, 10 users | Land with one asset team |
| Team | $1,499 / month | 25 wells, 25 users | Expand across rigs |
| Enterprise | Custom, annual | Unlimited | SSO, SLA, DPA, integrations |

Rules: annual prepay = 2 months free; sell Enterprise on annual contracts with 20-30% uplift for dedicated environment and support; price per **well and seat** because value and cost both scale with them; never discount below the cost-to-serve floor in section 5.

Add-ons to introduce once there is demand: extra wells ($40 each / month), data connector setup (one-time $2,500-$10,000), custom model calibration / consulting (day rate), private deployment (annual premium), training courses.

## 3b. Revenue model at a glance
Recurring subscriptions (core) + onboarding and integration services (cash, margin) + enterprise add-ons. Illustrative target: 10 Professional + 4 Team + 1 Enterprise at $60k/yr ≈ $178k ARR.

## 4. Sales motion
1. Website and LinkedIn content for drilling engineers → free trial or demo request (lands in Owner Console → Leads).
2. Trial emails and a 30-minute onboarding call: connect one data source, load one well, see first alerts.
3. Day 10 conversion call; Billing page "Request upgrade" creates a lead automatically.
4. Close with an order form and invoice (manual billing is normal in this industry). Admin activates the plan in Owner Console → Organizations.
5. Land and expand: more wells, more rigs, then the Enterprise agreement. Ask pilots for a reference and case study.

## 5. Unit economics (check monthly)
- Cost to serve per customer: Supabase + hosting + AI usage + support time. Start by estimating about $50-150/month for a Professional customer, to be measured.
- Target gross margin above 80%. Target CAC payback under 6 months. Watch trial→paid conversion (goal above 20% of qualified trials) and net revenue retention (goal above 110%).
- The Owner Console shows MRR, ARR, paying customers, trials, leads and users.

## 6. Getting paid
Today: invoice by bank transfer or card link; set the organization to **active** in the console after payment. Next (when volume justifies): connect Stripe Billing or Paystack/Flutterwave, create a checkout and a webhook edge function that writes to `billing_events` and calls `admin_set_org_plan`. Keep manual invoicing for Enterprise. Register the business, open a business bank account, and decide VAT/GST treatment of software exports with an accountant.

## 7. Protecting the business (see Legal Checklist)
Terms, Privacy, Acceptable Use, Engineering Safety Notice and DPA templates are in the app at `/legal/*`. Safety disclaimers, liability cap at 12 months of fees, customer owns its data, you own the software, no resale or competing use.

## 8. Roadmap that increases price and retention
1. WITSML/OSDU and historian connectors (unlocks Enterprise).
2. Trajectory, torque-and-drag and mud-weight-window views on top of the existing engines.
3. Daily drilling report and NPT/AFE cost dashboards (finance buyers).
4. PDF report exports with customer branding.
5. SSO (SAML) and per-asset permissions.
6. Offline-first rig-site mode (already designed in `docs/offline-recovery.md`).
7. Public API and webhooks for integrators.

## 9. Key risks
Safety liability (mitigated by disclaimers, human-in-the-loop design, insurance); long enterprise sales cycles (mitigate with paid pilots); data-sharing sensitivity (mitigate with isolation, DPA, optional private deployment); single-founder risk (document, automate, keep costs low).
