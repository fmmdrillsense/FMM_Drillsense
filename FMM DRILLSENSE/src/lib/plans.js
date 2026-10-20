// Public plan catalogue. Mirrors public.billing_plans; prices are launch hypotheses to validate with pilot customers.
// Change prices in the database (billing_plans) and here together.
export const PLANS = [
  {
    code: "pilot", name: "Pilot", price: 0, priceLabel: "Free", cadence: "14-day trial",
    tagline: "Evaluate on a real well before you commit.",
    limits: { wells: 3, seats: 5 },
    features: ["3 wells, 5 users", "Live monitor and gauges", "Alerts and well-control reference", "Engineering calculators", "30-day data retention"],
    cta: "Start free trial",
  },
  {
    code: "professional", name: "Professional", price: 499, priceLabel: "$499", cadence: "per month",
    tagline: "For a single asset team running active wells.",
    limits: { wells: 10, seats: 10 },
    features: ["10 wells, 10 users", "AI risk center and anomaly triage", "Decision simulator and optimization", "Historical analytics and exports", "180-day data retention", "Email support"],
    cta: "Start free trial", highlight: true,
  },
  {
    code: "team", name: "Team", price: 1499, priceLabel: "$1,499", cadence: "per month",
    tagline: "For operators with multiple rigs and engineering teams.",
    limits: { wells: 25, seats: 25 },
    features: ["25 wells, 25 users", "Everything in Professional", "API and connector access", "Decision-learning records and audit export", "365-day data retention", "Priority support"],
    cta: "Start free trial",
  },
  {
    code: "enterprise", name: "Enterprise", price: null, priceLabel: "Custom", cadence: "annual agreement",
    tagline: "For national oil companies, majors and service companies.",
    limits: { wells: null, seats: null },
    features: ["Unlimited wells and users", "SSO and custom roles", "Dedicated environment option", "Custom integrations (WITSML, OSDU, historians)", "SLA, DPA and security review", "Named support engineer"],
    cta: "Talk to sales",
  },
];
export const PLAN_BY_CODE = Object.fromEntries(PLANS.map((p) => [p.code, p]));
export const ANNUAL_DISCOUNT_NOTE = "Pay annually and get 2 months free.";
