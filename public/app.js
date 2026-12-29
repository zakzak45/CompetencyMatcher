const app = document.getElementById('app');
const toast = document.getElementById('toast');

const TRUST_LABEL = {
  claimed: 'Claimed',
  supported: 'Supported',
  confirmed: 'Confirmed',
  assessed: 'Assessed',
};

const STRENGTH_LABEL = {
  meets: 'Meets it — reviewed evidence',
  partial: 'Partly shown',
  claimed: 'Claimed only',
  none: 'No evidence yet',
};

const LEVEL_LABEL = { 1: 'Level 1 · basic', 2: 'Level 2 · works alone', 3: 'Level 3 · handles the unusual' };

let state = null;
let openAssessId = null;

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function showError(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showError.timer);
  showError.timer = setTimeout(() => (toast.hidden = true), 6000);
}

async function api(method, path, body) {
  const response = await fetch(path, {
    method,
    headers: body ? { 'content-type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok) {
    throw new Error(data.error || `Request failed (${response.status}).`);
  }
  state = data.state;
  render();
  return data;
}

function competency(code) {
  return state.competencies.find((c) => c.id === code) || { id: code, name: code };
}

function render() {
  if (!state) return;
  const { candidate } = state;
  const canWork = candidate.consentGranted;

  app.innerHTML = `
    <header class="top">
      <div>
        <h1>Competency evidence matching — prototype</h1>
        <p>Role family: ${esc(state.meta.roleFamily)} · framework v${esc(state.meta.frameworkVersion)} · local seed data, not real people</p>
      </div>
      <div class="row">
        <button class="secondary small" data-action="reset">Reset demo data</button>
      </div>
    </header>

    <div class="layout">
      ${renderCandidate(canWork)}
      ${renderPortfolio(canWork)}
      ${renderAssessor()}
      ${renderEmployer()}
      ${renderApplication(canWork)}
      ${renderAudit()}
    </div>

    <p class="hint" style="margin-top:18px">
      Rules the prototype follows: "no evidence" never means "cannot do it". Matching ignores name, photo, age,
      gender, race, address and institution. A person must review every result.
    </p>
  `;
}

function renderCandidate(canWork) {
  const c = state.candidate;
  const reviewed = state.evidence.filter((e) => e.trust === 'assessed').length;
  return `
    <section class="card">
      <h2>1. Candidate</h2>
      <h3>${esc(c.name)}</h3>
      <p class="hint">${esc(c.headline)}</p>
      <p>${esc(c.summary)}</p>
      <p class="hint">${state.evidence.length} evidence items · ${reviewed} reviewed by an assessor</p>
      <div class="consent ${canWork ? '' : 'off'}">
        <label class="checkline">
          <input type="checkbox" data-action="consent" ${canWork ? 'checked' : ''} />
          <span>Candidate agrees that her evidence is processed for job matching (POPIA consent).</span>
        </label>
        ${canWork ? '' : '<p class="hint">Consent is off. Adding evidence and sharing are blocked until she agrees again.</p>'}
      </div>
    </section>
  `;
}

function renderPortfolio(canWork) {
  return `
    <section class="card">
      <h2>2. Portfolio</h2>
      <p class="hint">Each item maps to competency IDs. A link or file makes it "supported"; a reviewer makes it "assessed".</p>
      ${canWork ? '' : '<p class="hint">Add evidence is blocked while consent is off.</p>'}
      <form data-action="add-evidence">
        <label for="ev-title">Title</label>
        <input id="ev-title" name="title" type="text" required placeholder="e.g. Replaced a failed power supply" />
        <div class="row" style="gap:10px">
          <div style="flex:1 1 180px">
            <label for="ev-type">Type</label>
            <select id="ev-type" name="type">
              <option>Work sample</option>
              <option>Photo record</option>
              <option>Test log</option>
              <option>Ticket export</option>
              <option>Link to published page</option>
              <option>Certificate</option>
              <option>Witness statement</option>
            </select>
          </div>
          <div style="flex:1 1 180px">
            <label for="ev-level">Level it shows</label>
            <select id="ev-level" name="proficiency">
              <option value="1">${esc(LEVEL_LABEL[1])}</option>
              <option value="2" selected>${esc(LEVEL_LABEL[2])}</option>
              <option value="3">${esc(LEVEL_LABEL[3])}</option>
            </select>
          </div>
        </div>
        <label for="ev-link">Link (optional)</label>
        <input id="ev-link" name="link" type="url" placeholder="https://…" />
        <label>Competencies this shows</label>
        <p class="hint" style="margin:0 0 4px">Scroll the list to see all ${state.competencies.length} competencies.</p>
        <div style="max-height:205px;overflow:auto;border:1px solid var(--line);border-radius:7px;padding:7px">
          ${state.competencies
            .map(
              (comp) => `<label class="checkline" style="margin:3px 0">
                <input type="checkbox" name="competency" value="${comp.id}" />
                <span>${esc(comp.name)} <span class="badge plain">${esc(comp.id)}</span></span>
              </label>`,
            )
            .join('')}
        </div>
        <label for="ev-ai">AI use declaration</label>
        <input id="ev-ai" name="aiUseDeclaration" type="text" placeholder="e.g. No AI used" />
        <div class="actions">
          <button type="submit" ${canWork ? '' : 'disabled'}>Add evidence</button>
        </div>
      </form>
      <h3>Items</h3>
      ${state.evidence.map(renderEvidence).join('')}
    </section>
  `;
}

function renderEvidence(item) {
  const assessment = item.assessments[item.assessments.length - 1];
  const assessor = assessment ? state.assessors.find((a) => a.id === assessment.assessorId) : null;
  const age = Math.floor((Date.now() - Date.parse(item.createdAt)) / 86400000);
  const expired = item.expiresAt && Date.parse(item.expiresAt) < Date.now();
  const comps = item.competencyIds.map((id) => competency(id).name).join(', ');
  return `
    <article class="ev ${assessment ? '' : 'unreviewed'}">
      <div class="head row" style="justify-content:space-between">
        <span class="title">${esc(item.title)}</span>
        <span class="badge plain">${esc(TRUST_LABEL[item.trust] || item.trust)}</span>
      </div>
      <div class="meta">
        ${esc(item.type)} · ${esc(LEVEL_LABEL[item.proficiency] || 'Level ?')} · ${age} days old${expired ? ' · EXPIRED' : ''}
        ${item.link ? ` · <a href="${esc(item.link)}" target="_blank" rel="noreferrer noopener">open item</a>` : ' · no work sample attached'}
      </div>
      <div class="meta">Competencies: ${esc(comps)}</div>
      <div class="meta">AI use: ${esc(item.aiUseDeclaration)}</div>
      ${assessment ? `<div class="feedback"><strong>${esc(assessor ? assessor.name : 'Assessor')}</strong> scored it level ${assessment.level}. ${esc(assessment.feedback)}</div>` : ''}
    </article>
  `;
}

function renderAssessor() {
  const queue = state.evidence.filter((e) => e.trust !== 'assessed');
  const one = queue.find((e) => e.id === openAssessId) || queue[0] || null;
  const assessor = state.assessors[0];

  return `
    <section class="card">
      <h2>3. Assessor review</h2>
      <p class="hint">Reviews use one rubric. A review sets the evidence level and marks the item "assessed".</p>
      <p class="hint">${esc(assessor.name)} · trained ${esc(assessor.trainedAt)} · no conflict of interest declared</p>
      ${queue.length === 0 ? '<p>Nothing is waiting for review.</p>' : ''}
      ${
        one
          ? `<form data-action="assess" data-id="${esc(one.id)}">
              <label for="queue">Item to review (${queue.length} waiting)</label>
              <select id="queue" data-action="pick-assess">
                ${queue
                  .map(
                    (item) =>
                      `<option value="${esc(item.id)}" ${item.id === one.id ? 'selected' : ''}>${esc(item.title)}</option>`,
                  )
                  .join('')}
              </select>
              <p class="hint" style="margin-top:8px">Competencies: ${esc(one.competencyIds.map((id) => competency(id).name).join(', '))}</p>
              <h3>${esc(state.rubric.name)}</h3>
              <p class="hint">Score each criterion from 1 (weak) to 4 (strong). The mean sets the level.</p>
              ${state.rubric.criteria
                .map(
                  (c) => `<div class="row" style="justify-content:space-between;gap:10px;margin:6px 0">
                    <span style="flex:1 1 200px;font-size:0.85rem">${esc(c.label)}</span>
                    <select name="score-${esc(c.id)}" style="width:auto">
                      <option value="1">1</option>
                      <option value="2">2</option>
                      <option value="3" selected>3</option>
                      <option value="4">4</option>
                    </select>
                  </div>`,
                )
                .join('')}
              <label for="feedback">Feedback to the candidate</label>
              <textarea id="feedback" name="feedback" required placeholder="What was good, what to add next time"></textarea>
              <div class="actions"><button type="submit">Record assessment</button></div>
            </form>`
          : ''
      }
    </section>
  `;
}

function renderRequirement(result, requirement) {
  return `
    <article class="req ${result.strength}">
      <div class="head">
        <span class="label">${esc(requirement.label)}</span>
        <span class="badge ${result.strength}">${esc(STRENGTH_LABEL[result.strength])}</span>
      </div>
      <div class="meta">
        ${esc(result.competencyName)} · ${esc(result.competencyId)} ·
        needs ${esc(LEVEL_LABEL[result.requiredLevel])} ·
        mapping confidence: ${esc(result.mappingConfidence)} · ${requirement.essential ? 'essential' : 'desirable'}
      </div>
      <ul>${result.reasons.map((reason) => `<li>${esc(reason)}</li>`).join('')}</ul>
      <div class="controls">
        <label><input type="checkbox" data-action="toggle-essential" data-id="${esc(requirement.id)}" ${requirement.essential ? 'checked' : ''} /> Essential</label>
        <label>Needed level
          <select data-action="set-level" data-id="${esc(requirement.id)}">
            ${[1, 2, 3].map((n) => `<option value="${n}" ${n === requirement.requiredLevel ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
        </label>
      </div>
    </article>
  `;
}

function renderEmployer() {
  const match = state.employerMatch;
  const all = state.candidateMatch;
  return `
    <section class="card">
      <h2>4. Employer view of shared evidence</h2>
      <p class="hint">
        ${esc(state.job.title)}, ${esc(state.job.location)} · ${esc(state.job.description)}
      </p>
      ${
        match
          ? `<div class="summary">${esc(match.statement)}</div>`
          : '<p><strong>No application yet.</strong> The candidate must choose which evidence to share (step 5).</p>'
      }
      <h3>Requirements</h3>
      ${state.requirements
        .map((r) => {
          const source = match || all;
          const result = source.requirements.find((x) => x.requirementId === r.id);
          return result ? renderRequirement(result, r) : '';
        })
        .join('')}
      <p class="hint">${match ? 'This list uses shared evidence only.' : 'This list uses all of the candidate’s evidence for preview. Share an application to see the employer view.'}</p>
    </section>
  `;
}

function renderApplication(canWork) {
  const application = state.application;
  const decision = application ? application.decision : null;
  const match = state.candidateMatch;

  return `
    <section class="card">
      <h2>5. Share, decide, challenge</h2>
      ${
        application
          ? `<div class="summary">
              Shared ${application.sharedEvidenceIds.length} item(s) on
              ${esc(new Date(application.submittedAt).toLocaleString())}.
              ${decision ? `<br /><strong>Decision: ${esc(decision.outcome)}</strong> by ${esc(decision.decidedBy)} — ${esc(decision.reason)}` : '<br />No decision recorded yet.'}
            </div>`
          : ''
      }
      <form data-action="share">
        <label>Evidence to share with the employer</label>
        ${state.evidence
          .map(
            (item) => `<label class="checkline">
              <input type="checkbox" name="share" value="${esc(item.id)}" ${application && application.sharedEvidenceIds.includes(item.id) ? 'checked' : ''} />
              <span>${esc(item.title)} <span class="badge plain">${esc(TRUST_LABEL[item.trust])}</span></span>
            </label>`,
          )
          .join('')}
        <div class="actions"><button type="submit" ${canWork ? '' : 'disabled'}>Submit application with these items</button></div>
      </form>

      ${
        application
          ? `<h3>Employer decision (a person must give a reason)</h3>
             <form data-action="decide" data-id="${esc(application.id)}">
               <div class="row">
                 <div style="flex:1 1 140px">
                   <label for="outcome">Outcome</label>
                   <select id="outcome" name="outcome">
                     <option value="shortlist">Shortlist for interview</option>
                     <option value="decline">Decline</option>
                   </select>
                 </div>
                 <div style="flex:2 1 220px">
                   <label for="decidedBy">Decided by</label>
                   <input id="decidedBy" name="decidedBy" type="text" value="Recruiter" />
                 </div>
               </div>
               <label for="reason">Reason</label>
               <textarea id="reason" name="reason" required placeholder="e.g. Strong hardware evidence; no assessed network evidence yet."></textarea>
               <div class="actions"><button type="submit">Record decision</button></div>
             </form>
             <h3>Challenge the result</h3>
             <form data-action="dispute" data-id="${esc(application.id)}">
               <label for="dispute">What is wrong?</label>
               <textarea id="dispute" name="reason" required placeholder="e.g. The network log is mine and was shared, but it is shown as missing."></textarea>
               <div class="actions"><button class="secondary" type="submit">Raise a dispute</button></div>
             </form>
             ${
               application.disputes.length
                 ? `<h3>Disputes</h3>${application.disputes
                     .map((d) => `<p class="hint">${esc(new Date(d.at).toLocaleString())} — ${esc(d.status)}: ${esc(d.reason)}</p>`)
                     .join('')}`
                 : ''
             }`
          : ''
      }

      <h3>What the candidate's gaps are</h3>
      <div class="summary">${esc(match.statement)}</div>
      ${
        match.gaps.length
          ? `<p class="hint">Next steps for essential requirements that are not yet met:</p>
             <ul class="next">
               ${match.gaps
                 .map((id) => {
                   const result = match.requirements.find((r) => r.requirementId === id);
                   const comp = competency(result.competencyId);
                   return `<li><strong>${esc(comp.name)}</strong> — ${esc(comp.behaviours[0])}. Acceptable evidence: ${esc(comp.evidenceTypes.join(', '))}.</li>`;
                 })
                 .join('')}
             </ul>`
          : '<p class="hint">Every essential requirement has assessed or confirmed evidence.</p>'
      }
    </section>
  `;
}

function renderAudit() {
  return `
    <section class="card">
      <h2>6. Audit log</h2>
      <p class="hint">Every change is recorded with the actor and the time.</p>
      <ul class="audit">
        ${state.audit
          .map(
            (entry) => `<li>
              <div>${esc(entry.detail)}</div>
              <div class="when">${esc(entry.actor)} · ${esc(entry.action)} · ${esc(new Date(entry.at).toLocaleString())}</div>
            </li>`,
          )
          .join('')}
      </ul>
    </section>
  `;
}

/* ---------- events ---------- */

document.addEventListener('submit', async (event) => {
  const form = event.target.closest('form[data-action]');
  if (!form) return;
  event.preventDefault();
  const data = new FormData(form);

  try {
    if (form.dataset.action === 'add-evidence') {
      const competencyIds = data.getAll('competency');
      if (!competencyIds.length) return showError('Choose at least one competency.');
      await api('POST', '/api/evidence', {
        title: data.get('title'),
        type: data.get('type'),
        proficiency: Number(data.get('proficiency')),
        link: data.get('link'),
        competencyIds,
        aiUseDeclaration: data.get('aiUseDeclaration') || 'Not stated',
      });
      form.reset();
      return;
    }

    if (form.dataset.action === 'assess') {
      const scores = {};
      state.rubric.criteria.forEach((c) => {
        scores[c.id] = Number(data.get(`score-${c.id}`));
      });
      await api('POST', `/api/evidence/${form.dataset.id}/assess`, {
        assessorId: state.assessors[0].id,
        scores,
        feedback: data.get('feedback'),
      });
      openAssessId = null;
      return;
    }

    if (form.dataset.action === 'share') {
      const ids = data.getAll('share');
      if (!ids.length) return showError('Choose at least one evidence item to share.');
      await api('POST', '/api/applications', { sharedEvidenceIds: ids });
      return;
    }

    if (form.dataset.action === 'decide') {
      await api('POST', `/api/applications/${form.dataset.id}/decision`, {
        outcome: data.get('outcome'),
        reason: data.get('reason'),
        decidedBy: data.get('decidedBy') || 'Recruiter',
      });
      return;
    }

    if (form.dataset.action === 'dispute') {
      await api('POST', `/api/applications/${form.dataset.id}/disputes`, { reason: data.get('reason') });
      return;
    }
  } catch (error) {
    showError(error.message);
  }
});

document.addEventListener('change', async (event) => {
  const el = event.target;
  const action = el.dataset.action;

  try {
    if (action === 'consent') {
      await api('POST', '/api/consent', { granted: el.checked });
      return;
    }
    if (action === 'pick-assess') {
      openAssessId = el.value;
      render();
      return;
    }
    if (action === 'toggle-essential') {
      await api('PATCH', `/api/requirements/${el.dataset.id}`, { essential: el.checked });
      return;
    }
    if (action === 'set-level') {
      await api('PATCH', `/api/requirements/${el.dataset.id}`, { requiredLevel: Number(el.value) });
      return;
    }
  } catch (error) {
    showError(error.message);
    render();
  }
});

document.addEventListener('click', async (event) => {
  const el = event.target.closest('[data-action="reset"]');
  if (!el) return;
  try {
    await api('POST', '/api/reset');
    openAssessId = null;
  } catch (error) {
    showError(error.message);
  }
});

/* ---------- start ---------- */

try {
  const response = await fetch('/api/state');
  const data = await response.json();
  state = data.state;
  render();
} catch (error) {
  app.innerHTML = `<p class="loading">Could not load the prototype: ${esc(error.message)}. Start the server with <code>npm start</code>.</p>`;
}
