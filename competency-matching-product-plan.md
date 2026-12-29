# Competency evidence matching: what it takes to become a real product

South Africa focus. Prepared December 2026. Targets, team sizes and timelines are planning assumptions, not researched estimates.

## 1. Product definition

**Problem.** Employers and job seekers have no consistent, evidence-based way to compare demonstrated competencies with what a role requires.

**Promise.**
- Candidates see what a role asks for, what they can already show and what to do about gaps.
- Employers see evidence per requirement, not just a CV.
- Assessors and institutions can vouch for specific work.

**What it must not be.** An automatic rejection engine or a single "employability score" for a person.

**Starting wedge.** One role family (for example junior data or IT support), one TVET college or university, and three to five employers with real entry-level vacancies.

**Main assumptions to test**
1. Employers will change how they screen if evidence is easier to read than a CV.
2. Candidates will do extra work to create evidence.
3. Qualified people will review that evidence reliably.
4. Someone will pay, and it is not the job seeker.

## 2. Users and jobs

| User | Needs to |
|---|---|
| Candidate | Build a portfolio, control who sees it, understand gaps, apply |
| Employer or recruiter | Define requirements, compare evidence, record decisions |
| Assessor | Review work against a rubric, declare conflicts of interest |
| Institution | Confirm qualifications, see which competencies graduates lack |
| Project owner | Post scoped work and give feedback |
| Administrator | Verify organisations, handle disputes, manage the competency list |

## 3. Core workflows

1. **Candidate onboarding:** consent, profile, upload evidence, confirm suggested competency tags.
2. **Job intake:** employer pastes a description, the system suggests requirements, the employer edits them and marks each essential or desirable.
3. **Verification:** assessor receives evidence, scores it against a rubric, gives feedback.
4. **Matching:** each requirement shows its evidence, strength and age, or "no evidence".
5. **Application:** candidate chooses what to share with that employer.
6. **Decision:** a person shortlists or declines and records a reason.
7. **Challenge:** candidate asks why, corrects data or requests another review.
8. **Outcome:** interview, hire and later performance feedback, collected with consent.

## 4. Features by stage

**Minimum viable product**
- Accounts and roles
- Portfolio with links and file uploads
- Controlled competency list for one role family
- Job requirement editor
- Rubric-based review
- Explainable match view
- Consent, sharing, export and deletion
- Audit log

**Second stage**
- AI-assisted parsing of CVs and job descriptions, always confirmed by a person
- Project marketplace to close gaps (the skills-to-project idea)
- Institution confirmation of qualifications
- Employer and institution dashboards
- Email or WhatsApp notifications

**Later**
- More role families and languages
- Integrations with applicant tracking systems
- Portable, digitally signed credentials
- Outcome-based calibration of matching

## 5. Competency framework

- Each competency needs an ID, plain name, description, observable behaviours, proficiency levels and acceptable evidence types.
- Map to existing South African structures where possible: the NQF and SAQA records, QCTO occupational qualifications and the Organising Framework for Occupations. Check the reuse terms of each.
- Keep synonyms separate from competencies, so different job wording maps to one ID.
- Version every change and keep old matches reproducible.
- Assign an owner, with a panel of employers and educators who review it regularly.

## 6. Evidence and trust

| Level | Meaning |
|---|---|
| Claimed | The candidate says so |
| Supported | A work sample or document is attached |
| Confirmed | The issuer confirms a document or qualification is genuine |
| Assessed | A qualified reviewer scored the work against a rubric |

Authenticity and ability are separate questions. A genuine certificate does not prove current skill.

Also needed: authorship checks (short follow-up task or interview), AI-use declaration, plagiarism handling, evidence expiry dates, assessor training, agreement checks between assessors, and sanctions for fake reviews or organisations.

## 7. Matching engine

1. Extract candidate requirements and evidence items.
2. Map both to competency IDs with a confidence value.
3. Ask a person to confirm uncertain or important mappings.
4. Apply transparent rules: required level, evidence level, recency.
5. Show results per competency, including what is unknown.

**Rules**
- "No evidence" never means "cannot do it".
- Do not use name, photo, age, gender, race, address or institution prestige in matching.
- Do not train on past hiring decisions without testing for inherited bias.
- Treat uploaded text as untrusted, including hidden instructions aimed at an AI model.

**Quality tests:** a labelled set of real job descriptions and portfolios, precision and recall of mappings, negation and synonym cases, agreement with expert judgement, and error rates compared across groups.

## 8. Data model

`User`, `Organisation`, `CandidateProfile`, `Competency`, `CompetencyVersion`, `Qualification`, `Evidence`, `Assessment`, `Rubric`, `Job`, `Requirement`, `Match`, `Application`, `Decision`, `ConsentGrant`, `Dispute`, `AuditEvent`

Key links: evidence supports competencies, assessments judge evidence, requirements point to a competency and level, and a match stores the versions it used.

## 9. Technical architecture

A suggested starting point, not the only choice:

- **Frontend:** responsive web app (React or similar), low data use, works on inexpensive phones
- **Backend:** one modular application (Django, Rails or Node) with a REST API
- **Database:** PostgreSQL
- **Files:** encrypted object storage with malware scanning and size limits
- **Jobs:** background queue for parsing and notifications
- **AI:** replaceable model service returning structured suggestions, with prompts and versions logged
- **Search:** database search first
- **Operations:** separate test and production environments, automated tests, monitoring, backups with tested restores

Avoid microservices and blockchain at the start.

## 10. Security

- Multi-factor sign-in for employers, assessors and administrators
- Role-based access, with each organisation's data isolated
- Encryption in transit and at rest
- Expiring links for evidence
- Rate limits, dependency scanning and an independent penetration test before launch
- Incident response plan, including breach notification

## 11. Legal and ethical work

Get a South African lawyer to confirm all of this.

- **POPIA notice and purpose:** tell people what is processed, why and who receives it.
- **Automated decisions (POPIA section 71):** it restricts decisions based solely on automated processing that have legal or substantial effects, with limited exceptions. Keep meaningful human review, explain the logic and allow representations. A rubber-stamp click is unlikely to be enough.
- **Other POPIA duties:** information officer, operator agreements, retention schedule, access and correction requests, cross-border transfer rules (relevant to overseas AI and hosting), and extra care for children and special personal information.
- **Fair recruitment:** assess unfair discrimination risk under the Employment Equity Act, including any assessments used to select people. Provide disability accommodations.
- **Employment Services Act:** check whether the business counts as a private employment agency and must register. Do not charge work seekers for placement services.
- **Intellectual property:** candidates should know who owns project work. Confidential employer work must not end up in public portfolios.
- **Unpaid labour:** limit project size and do not let employers get commercial work free under the name of assessment.

## 12. Business model

| Option | Watch out for |
|---|---|
| Employer subscription | Needs enough qualified candidates |
| Institution licence | Long procurement cycles |
| Sponsored assessments or projects | Sponsor influence on results |
| Grants or skills-development funding | Eligibility and dependence |

Candidates use it free. Main costs: assessor time, support, sales, engineering, AI usage, hosting, legal and security. Model assessor cost per reviewed item early, because it may decide whether the business works.

## 13. Roadmap

| Phase | Indicative time | Exit test |
|---|---|---|
| Discovery: interview candidates, employers, assessors | 4 to 6 weeks | A role family and committed partners |
| Manual pilot using forms and spreadsheets | 6 to 8 weeks | Employers use evidence in real shortlisting |
| MVP build | 10 to 14 weeks | Security, privacy and accessibility checks pass |
| Controlled pilot | 3 to 6 months | Success measures met |
| Expansion | After the pilot | Unit costs and assessor supply hold up |

**Small team:** product lead, two developers, a part-time designer, a competency or assessment specialist, a partnerships person and legal and security advisers.

## 14. Success measures

Set the baseline first, then agree targets with partners.

- Share of reviewed items returned within five working days
- Agreement between assessors
- Employer time to shortlist
- Share of candidates who understand their results
- Interviews and hires, and retention at three and six months
- Outcome differences across demographic groups, using data collected separately and voluntarily
- Disputes raised and resolved
- Cost per reviewed item and per successful placement

## 15. Key risks

| Risk | Response |
|---|---|
| Employers ignore it | Sign pilot employers before building |
| Too few assessors | Narrow scope, pay reviewers, sample quality |
| Faked or AI-written evidence | Follow-up tasks and interviews |
| Biased outcomes | Audits, human review, ability to pause matching |
| Excludes people with little data or time | Short tasks, mobile design, assisted onboarding |
| Data breach | Collect less, restrict access, delete on schedule |

## 16. Before writing code

- [ ] Interview at least 15 candidates, 8 employers and 5 assessors
- [ ] Choose one role family and define 8 to 12 competencies
- [ ] Write rubrics and test that two assessors score alike
- [ ] Get written pilot commitments
- [ ] Complete a privacy impact assessment
- [ ] Run the matching by hand for 20 real applications

## Sources for the legal points

- [Bowmans: AI in the workplace and POPIA](https://bowmanslaw.com/insights/south-africa-ai-in-the-workplace-2-of-6-popia-considerations/)
- [Department of Labour statement on agency fees](https://www.gov.za/news/media-statements/labour-private-employment-agencies-service-fees-17-feb-2015)
- [Employment Services Act 4 of 2014](https://www.parliament.gov.za/storage/app/media/Acts/2014/Act_4_of_2014_Employment_Services_Act.pdf)
