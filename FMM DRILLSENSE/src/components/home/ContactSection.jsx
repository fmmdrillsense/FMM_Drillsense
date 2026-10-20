import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const INTERESTS = [["demo", "Book a demo"], ["enterprise", "Enterprise / procurement"], ["pricing", "Pricing question"], ["other", "Something else"]];

/** Demo-request form. Submissions land in the owner console under Leads. */
export default function ContactSection() {
  const [form, setForm] = useState({ name: "", email: "", company: "", role: "", interest: "demo", message: "" });
  const [state, setState] = useState({ status: "idle", error: "" });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setState({ status: "sending", error: "" });
    const { data, error } = await supabase.rpc("submit_lead", {
      _full_name: form.name, _email: form.email, _company: form.company, _role_title: form.role, _interest: form.interest, _message: form.message,
    });
    if (error || data === false) setState({ status: "error", error: data === false ? "Too many requests from this email. Please try again later." : "We could not send your request. Please email us instead." });
    else setState({ status: "sent", error: "" });
  };

  return (
    <section id="contact" className="ds-section ds-contact" tabIndex={-1} aria-labelledby="ds-contact-title">
      <div className="ds-shell ds-contact__grid">
        <div>
          <p className="ds-eyebrow">Talk to us</p>
          <h2 id="ds-contact-title" className="ds-h2">See DrillSense on your own wells.</h2>
          <p className="ds-body">Tell us about your operation. We reply within one business day with a walkthrough, security documentation and, for larger teams, a pilot plan.</p>
          <ul className="ds-contact__points">
            <li>Private workspace per organization with row-level data isolation</li>
            <li>Order forms, invoicing and DPA for enterprise customers</li>
            <li>Onboarding help connecting your WITSML or OpenLab data source</li>
          </ul>
        </div>
        {state.status === "sent" ? (
          <div className="ds-form ds-form--done" role="status"><h3>Thank you.</h3><p>Your request is in. A member of the team will contact you at {form.email} shortly.</p></div>
        ) : (
          <form className="ds-form" onSubmit={submit}>
            <div className="ds-form__row">
              <label>Full name<input required minLength={2} maxLength={120} value={form.name} onChange={set("name")} autoComplete="name" /></label>
              <label>Work email<input required type="email" maxLength={200} value={form.email} onChange={set("email")} autoComplete="email" /></label>
            </div>
            <div className="ds-form__row">
              <label>Company<input maxLength={160} value={form.company} onChange={set("company")} autoComplete="organization" /></label>
              <label>Job title<input maxLength={120} value={form.role} onChange={set("role")} autoComplete="organization-title" /></label>
            </div>
            <label>I am interested in
              <select value={form.interest} onChange={set("interest")}>{INTERESTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </label>
            <label>Message (optional)<textarea rows={4} maxLength={2000} value={form.message} onChange={set("message")} placeholder="Rigs, wells, data sources, timeline…" /></label>
            {state.status === "error" && <p className="ds-form__error" role="alert">{state.error}</p>}
            <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg" disabled={state.status === "sending"}>
              {state.status === "sending" ? <><Loader2 className="animate-spin" aria-hidden="true" /> Sending…</> : <>Request a demo <Send aria-hidden="true" /></>}
            </button>
            <p className="ds-form__fine">By submitting you agree to be contacted about DrillSense. See our <a href="/legal/privacy">Privacy Policy</a>.</p>
          </form>
        )}
      </div>
    </section>
  );
}
