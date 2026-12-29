# Competency evidence matching — prototype

A small working prototype of the product described in
[`competency-matching-product-plan.md`](competency-matching-product-plan.md).
It covers the minimum viable product list in section 4: roles, a portfolio, one
competency framework for one role family, a job requirement editor, rubric-based
review, an explainable match view, consent and sharing, and an audit log.

It is a prototype, not a product. See "Not built" below.

## Run it

```bash
npm start
```

Then open <http://localhost:3000>. Node 20 or newer. No dependencies, no build step,
no database server.

The first start copies `data/seed.json` to `data/db.json`. All changes are saved
there, so your edits survive a restart. To go back to the starting data, press
**Reset demo data** in the page header, or run `npm run reset` before you start the server.

Use `PORT=8080 npm start` for a different port.

## The demo story

One role family (junior IT support, 8 competencies), one candidate (Thandi Mokoena),
one job at Harbour Bay Logistics, and one trained assessor. All names and documents
are made up.

The six panels follow the plan's workflows:

1. **Candidate** — profile and POPIA consent. With consent off, adding evidence and
   sharing are blocked on the server, not only in the page.
2. **Portfolio** — add evidence, tag it with competency IDs, set the level it shows.
   A link or file makes the item *supported*; no attachment stays *claimed*.
3. **Assessor review** — pick an item from the queue, score the four rubric criteria
   from 1 to 4, and write feedback. The mean score sets the level. Reviewed evidence
   becomes *assessed*.
4. **Employer view** — the job requirements. Each one shows its competency ID, the
   needed level, the mapping confidence, and the evidence or the reason there is none.
   The employer can mark a requirement essential or desirable and change the level.
5. **Share, decide, challenge** — the candidate chooses which items the employer sees.
   The employer view uses shared items only. A decision must carry a written reason.
   The candidate can raise a dispute.
6. **Audit log** — each change with the actor and time.

The candidate sees "what to do next": for each essential requirement that is not yet
met, it names the behaviour and the acceptable evidence types from the competency.

## Matching rules

The engine is `lib/match.js`. It follows section 7 of the plan.

Evidence levels, weakest to strongest: `claimed`, `supported`, `confirmed`, `assessed`.

For each requirement the prototype picks the strongest live evidence item, then says:

| Result | Meaning |
| --- | --- |
| Met | Assessed or confirmed evidence at or above the needed level |
| Partly shown | A work sample is attached but no reviewer scored it, or the level is too low |
| Claimed only | The candidate says so, with nothing attached |
| No evidence yet | Nothing shared; the page says this does not mean the candidate cannot do it |

Recency: items past their expiry date are not used for the strongest result, and a
reason says so. Items older than 540 days add "ask for something more recent".

Matching never uses name, photo, age, gender, race, address or institution. There is
no single score for a person — the summary counts requirements, and the plan's rule
that a person must review every result is printed in the match statement.

## Files

```
server.js              HTTP server, REST API, JSON file store, audit log
lib/match.js           matching engine (evidence levels, recency, per-requirement reasons)
data/seed.json         demo framework, rubric, candidate, job, requirements, evidence
data/db.json           working copy, made on first start (gitignored)
public/index.html      page shell
public/app.js          all UI: render and event handling
public/styles.css      styles, mobile first
```

The data shape follows section 8 of the plan. Match results are computed on every
request and shown with the competency and evidence versions they used. They are not stored.

## Not built

These parts of the plan are missing or faked, and the prototype does not show that
they are safe:

- No sign-in, accounts, roles or multi-factor. Every request is trusted. Do not run
  this on a public address.
- File upload is a link field only. No object storage, virus scan or size limit.
- No AI parsing of CVs or job descriptions. Requirement mapping confidence is hand-set
  in the seed data.
- One candidate, one job, one rubric, no institution confirmation, no notifications,
  no dispute handling beyond recording it, no deletion or export.
- Level from rubric scores is a simple mean. It is not validated, and no two assessors
  were compared.
- Nothing has been checked against POPIA, the Employment Equity Act or the Employment
  Services Act. Section 11 of the plan still needs a South African lawyer.
