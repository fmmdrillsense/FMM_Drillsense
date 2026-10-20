# Legal and compliance checklist (not legal advice)

The in-app documents at `/legal/*` are templates. Before charging customers, have a lawyer in your jurisdiction review them and complete every `[BRACKETED]` item in `src/lib/legalContent.js`.

## Before launch
- [ ] Register the company (limited liability) and keep personal assets separate from the product.
- [ ] Fill in legal entity name, address, governing law and courts in `legalContent.js`; set up `legal@` and `privacy@` mailboxes.
- [ ] Lawyer review of Terms, Privacy, AUP, Safety Notice and DPA. Pay particular attention to the liability cap, safety disclaimer, indemnities and governing law for your target customers.
- [ ] Professional indemnity / tech E&O and cyber insurance. Required by many oil and gas procurement teams.
- [ ] Trademark search and filing for "FMM DrillSense"; domain and social handles.
- [ ] Confirm you own all code: contributor and contractor IP assignment agreements; check open-source licences of dependencies.
- [ ] Accountant: tax registration, VAT/GST on software exports, invoicing format, currency.

## When selling to larger customers
- [ ] Signed order form template (term, fees, renewal, support hours, SLA).
- [ ] Signed DPA with sub-processor list (Supabase, Vercel, email, payments).
- [ ] Security questionnaire answers: encryption, access control, row-level security, audit log, backups, incident response, vulnerability disclosure.
- [ ] Consider SOC 2 Type I/II or ISO 27001 once enterprise revenue justifies it.
- [ ] Export-control and sanctions screening of customers and users.
- [ ] Data residency options (Supabase region) for national oil companies.

## Product safeguards already built in
- Terms and privacy acceptance recorded at sign-up (`terms_version` in user metadata).
- Engineering Safety Notice linked from registration and footer; "decision support, not certified well control" wording in the UI.
- Tenant isolation through row-level security; audit logging; admin actions logged to `platform_audit_events`.
- Read-only mode after trial expiry so safety-relevant history is never withheld.
