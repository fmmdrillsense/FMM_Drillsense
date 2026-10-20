// Legal documents shown at /legal/:doc. TEMPLATES: have a qualified lawyer in your jurisdiction review and
// complete every [BRACKETED] item before taking paying customers. Bump LEGAL_VERSION whenever text changes materially.
export const LEGAL_VERSION = "2026-10-20";
export const COMPANY = {
  name: "FMM DrillSense",
  legalEntity: "[LEGAL ENTITY NAME, e.g. FMM DrillSense Ltd.]",
  address: "[REGISTERED ADDRESS]",
  email: "legal@fmmdrillsense.com",
  privacyEmail: "privacy@fmmdrillsense.com",
  jurisdiction: "[GOVERNING LAW AND COURTS, e.g. the laws of Ghana and the courts of Accra]",
};

export const LEGAL_DOCS = {
  terms: {
    title: "Terms of Service",
    summary: "The agreement between your organization and FMM DrillSense for use of the platform.",
    sections: [
      ["1. Agreement", `These Terms govern access to and use of the ${COMPANY.name} platform (the "Service") provided by ${COMPANY.legalEntity} ("we", "us"). By creating an account or using the Service you agree to these Terms on behalf of your organization ("Customer") and confirm you have authority to do so.`],
      ["2. The Service and plans", "The Service is a software-as-a-service drilling data and engineering decision-support platform. Features, wells, users and data retention depend on the plan stated on your order form or billing page. We may improve, change or retire features with reasonable notice, and will not materially reduce the core functionality of a paid plan during its paid term."],
      ["3. Trials", "A free trial lasts 14 days unless we state otherwise. At the end of the trial the workspace becomes read-only until a paid plan is activated. We retain trial data for at least 30 days after expiry so you can upgrade or export it."],
      ["4. Fees and payment", "Fees are stated in US dollars, exclude taxes, and are invoiced in advance monthly or annually. Invoices are due within 14 days unless agreed otherwise. Late amounts may suspend write access after written notice. Fees are non-refundable except where required by law or stated in an order form. We may change list prices on 60 days' notice, effective at your next renewal."],
      ["5. Accounts and security", "Customer is responsible for its users, for keeping credentials confidential, and for activity under its accounts. Notify us promptly of unauthorized access. Each organization's data is logically isolated from other customers."],
      ["6. Customer data", "As between the parties, Customer owns all drilling, well, sensor and other data it submits (\"Customer Data\"). Customer grants us a limited licence to host, process and display Customer Data solely to provide, secure and support the Service. We may use aggregated, de-identified usage and performance statistics that do not identify Customer or any well to improve the Service."],
      ["7. Our intellectual property", "We and our licensors own the Service, its models, calculation engines, software, documentation and branding. Customer receives a non-exclusive, non-transferable, non-sublicensable right to use the Service during the subscription term. Customer must not copy, reverse engineer, resell, white-label, or use the Service to build a competing product, or benchmark and publish results without our consent."],
      ["8. Engineering and safety disclaimer", "The Service provides decision support only. Alerts, risk scores, calculations and AI output are investigation aids, are not certified well-control limits, and do not replace the judgement, procedures or approvals of qualified drilling and well-control personnel. Customer remains solely responsible for all operational decisions, for verifying inputs and outputs, and for compliance with its operating procedures, regulations and industry standards. The Service must not be used as the sole means of detecting or responding to a well-control event. See the Engineering Safety Notice."],
      ["9. Acceptable use", "Use of the Service is subject to the Acceptable Use Policy."],
      ["10. Confidentiality", "Each party will protect the other's non-public information with at least reasonable care and use it only to perform under these Terms, except where disclosure is required by law."],
      ["11. Warranties and disclaimer", "We will provide the Service with reasonable skill and care. EXCEPT AS EXPRESSLY STATED, THE SERVICE IS PROVIDED \"AS IS\" AND WE DISCLAIM ALL OTHER WARRANTIES, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NON-INFRINGEMENT, AND DO NOT WARRANT THAT THE SERVICE WILL BE UNINTERRUPTED, ERROR-FREE, OR THAT ANY MODEL OUTPUT IS ACCURATE FOR A GIVEN WELL."],
      ["12. Limitation of liability", "TO THE MAXIMUM EXTENT PERMITTED BY LAW, NEITHER PARTY IS LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL OR CONSEQUENTIAL DAMAGES, OR FOR LOST PROFITS, LOST PRODUCTION, NON-PRODUCTIVE TIME, RIG-TIME COSTS, OR LOSS OF DATA. OUR TOTAL AGGREGATE LIABILITY ARISING OUT OF THE SERVICE IS LIMITED TO THE FEES PAID BY CUSTOMER FOR THE SERVICE IN THE 12 MONTHS BEFORE THE EVENT GIVING RISE TO THE CLAIM. These limits do not exclude liability that cannot be excluded by law."],
      ["13. Indemnity", "Customer will defend and indemnify us against third-party claims arising from Customer Data, Customer's breach of the Acceptable Use Policy, or operational decisions made by Customer using the Service. We will defend Customer against third-party claims that the Service, as provided, infringes that party's intellectual property rights, subject to prompt notice and cooperation."],
      ["14. Term and termination", "Subscriptions renew automatically for the same period unless cancelled before renewal. Either party may terminate for material breach not cured within 30 days of notice. On termination Customer may export Customer Data for 30 days, after which we delete it, subject to legal retention duties and backup cycles."],
      ["15. Export controls and compliance", "Customer will not use the Service in violation of applicable sanctions, export-control or anti-corruption laws."],
      ["16. General", `These Terms, with each order form and linked policy, are the entire agreement. They are governed by ${COMPANY.jurisdiction}. We may update these Terms by posting a new version and, for material changes, notifying account owners; continued use after the effective date is acceptance. Contact: ${COMPANY.email}.`],
    ],
  },
  privacy: {
    title: "Privacy Policy",
    summary: "What personal data we collect, why, and the rights you have.",
    sections: [
      ["1. Who we are", `${COMPANY.legalEntity}, ${COMPANY.address}, operates ${COMPANY.name}. For questions or requests write to ${COMPANY.privacyEmail}.`],
      ["2. Data we process", "Account data (name, work email, organization, role), authentication and security logs, usage and audit records, support communications, and billing contact details. Customer Data (wells, drilling channels, alerts and similar operational records) is processed on the Customer's behalf; for that data Customer is the controller and we are the processor."],
      ["3. Why we process it", "To provide and secure the Service, authenticate users, send service messages, invoice customers, provide support, comply with law, and improve reliability. We do not sell personal data and do not use Customer Data to advertise."],
      ["4. Legal bases", "Performance of a contract, our legitimate interests in operating and securing the Service, compliance with legal obligations, and consent where required (for example optional marketing)."],
      ["5. Sub-processors and hosting", "We use infrastructure providers to host the database and application (currently Supabase and Vercel) and email, payment and monitoring providers as needed. A current list is available on request and under a Data Processing Agreement. Data may be processed in the European Union and other regions with appropriate safeguards."],
      ["6. Retention", "Customer Data is kept for the retention period of the plan and deleted within 30 days after termination or on verified request, except for encrypted backups that expire on a rolling schedule. Audit logs are kept for security and legal purposes."],
      ["7. Your rights", `Depending on where you live you may request access, correction, deletion, portability, restriction or objection, and may lodge a complaint with your data protection authority. Contact ${COMPANY.privacyEmail}. If you are an end user of a Customer, contact your organization first.`],
      ["8. Security", "Data is encrypted in transit and at rest, access is controlled by row-level security and role-based permissions, administrative actions are audited, and access by our staff is limited and logged. No system is perfectly secure; we will notify affected customers of a personal-data breach without undue delay."],
      ["9. Cookies", "We use only essential storage needed to keep you signed in and remember interface preferences. We do not use advertising cookies."],
      ["10. Changes", "We will post updates here and notify account owners of material changes."],
    ],
  },
  aup: {
    title: "Acceptable Use Policy",
    summary: "What you may and may not do with the Service.",
    sections: [
      ["1. Permitted use", "Use the Service for your organization's lawful drilling engineering, monitoring and analysis work, within the limits of your plan."],
      ["2. Prohibited", "You must not: attempt to access another organization's data; probe, scan or test the Service's security without written permission; overload or disrupt the Service; upload malware or unlawful content; share credentials; resell, sublicense or provide the Service as a bureau service to third parties; scrape or extract the Service's models or calculations in bulk; use the Service to build a competing product; or use it in violation of sanctions or export-control laws."],
      ["3. Data you upload", "You must have the right to upload the data you submit, including any third-party or partner-operated well data, and comply with confidentiality duties owed to joint-venture partners and regulators."],
      ["4. Safety-critical use", "Do not rely on the Service as the only barrier or alarm for well control. Keep independent, certified instrumentation and procedures in place at all times."],
      ["5. Enforcement", "We may suspend access to prevent harm, security risk or legal violation, and will restore it once resolved. Report vulnerabilities responsibly to " + COMPANY.email + "."],
    ],
  },
  safety: {
    title: "Engineering Safety Notice",
    summary: "How to use DrillSense output safely and where its limits are.",
    sections: [
      ["Decision support, not control", "FMM DrillSense analyses data you provide and presents alerts, risk scores, calculations and recommendations to help qualified engineers. It does not control rig equipment and is not a certified safety system, a substitute for a well control specialist, or approved well-control limits."],
      ["Verify before acting", "Check input data quality (sensor calibration, units, depth reference), compare results with your well program, offset wells and operating limits, and obtain the approvals required by your company's management of change and well-control procedures before acting."],
      ["Model limits", "Calculations such as ECD, MAASP, kill sheets, torque and drag, and trajectory use stated engineering assumptions. Soft-string torque and drag, simplified hydraulics and statistical or AI scoring will not match every well geometry, fluid or formation. Missing or stale data can produce misleading results; the platform marks missing values as unavailable rather than assuming zero."],
      ["AI output", "AI assistant responses may be incomplete or wrong. They are guidance for a qualified person to review, never an instruction to act."],
      ["Keep primary barriers", "Maintain independent certified instrumentation, alarms and trained crews as the primary means of detecting and responding to kicks, losses and other well-control events."],
    ],
  },
  dpa: {
    title: "Data Processing Terms",
    summary: "Summary of processor commitments. A signed DPA is available to paid customers on request.",
    sections: [
      ["Roles", "For Customer Data containing personal data, Customer is the controller and FMM DrillSense is the processor. We process it only on Customer's documented instructions as set out in the Terms and your use of the Service."],
      ["Commitments", "Confidentiality of personnel; appropriate technical and organizational security measures; assistance with data-subject requests and impact assessments; notification of personal-data breaches without undue delay; deletion or return of data at the end of services; and audit information on reasonable request."],
      ["Sub-processors", "Customer authorises the sub-processors listed on request and we will give notice of changes so Customer may object on reasonable grounds."],
      ["Transfers", "Where personal data is transferred outside its region of origin we rely on approved transfer mechanisms such as standard contractual clauses."],
      ["Request a signed DPA", `Email ${COMPANY.email} from your organization account owner's address.`],
    ],
  },
};
export const LEGAL_ORDER = ["terms", "privacy", "aup", "safety", "dpa"];
