import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMatch, TRUST_LEVELS } from './lib/match.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(root, 'data', 'db.json');
const SEED_PATH = path.join(root, 'data', 'seed.json');
const PUBLIC_DIR = path.join(root, 'public');
const PORT = Number(process.env.PORT || 3000);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

let db = null;
let writeChain = Promise.resolve();

async function loadDb() {
  try {
    db = JSON.parse(await fs.readFile(DB_PATH, 'utf8'));
  } catch {
    db = JSON.parse(await fs.readFile(SEED_PATH, 'utf8'));
    await saveDb();
  }
}

function saveDb() {
  const snapshot = JSON.stringify(db, null, 2);
  writeChain = writeChain.then(() => fs.writeFile(DB_PATH, snapshot));
  return writeChain;
}

function nextId(prefix) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function audit(actor, action, detail) {
  db.audit.unshift({
    id: nextId('aud'),
    at: new Date().toISOString(),
    actor,
    action,
    detail,
  });
  db.audit = db.audit.slice(0, 200);
}

function dayStamp() {
  return new Date().toISOString().slice(0, 10);
}

function latestApplication() {
  return db.applications[db.applications.length - 1] || null;
}

/** The state the browser renders. Match views are computed here, never stored. */
function viewState() {
  const job = db.jobs[0];
  const application = latestApplication();
  const shared = application ? new Set(application.sharedEvidenceIds) : null;

  return {
    meta: db.meta,
    candidate: db.candidate,
    competencies: db.competencies,
    rubric: db.rubric,
    assessors: db.assessors,
    organisations: db.organisations,
    evidence: db.evidence,
    job,
    requirements: db.requirements,
    application,
    audit: db.audit,
    candidateMatch: buildMatch(db, job, null),
    employerMatch: shared ? buildMatch(db, job, shared) : null,
    sharedCount: shared ? shared.size : 0,
  };
}

function send(res, status, body, headers = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...headers,
  });
  res.end(payload);
}

function fail(res, status, error) {
  send(res, status, { ok: false, error });
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 200_000) throw new Error('Request body is too large.');
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Error('Body must be JSON.');
  }
}

function requireConsent(res) {
  if (!db.candidate.consentGranted) {
    fail(res, 409, 'The candidate must grant consent before evidence is added.');
    return false;
  }
  return true;
}

function levelFromScores(rubric, scores) {
  const values = rubric.criteria.map((c) => Number(scores[c.id]));
  if (values.some((v) => !Number.isFinite(v) || v < 1 || v > 4)) {
    return null;
  }
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const level = mean >= 3.5 ? 3 : mean >= 2.5 ? 2 : 1;
  return { level, mean: Number(mean.toFixed(2)) };
}

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);

  if (req.method === 'GET' && url.pathname === '/api/state') {
    return send(res, 200, { ok: true, state: viewState() });
  }

  if (req.method === 'POST' && url.pathname === '/api/reset') {
    db = JSON.parse(await fs.readFile(SEED_PATH, 'utf8'));
    await saveDb();
    return send(res, 200, { ok: true, state: viewState() });
  }

  if (req.method === 'POST' && url.pathname === '/api/consent') {
    const body = await readBody(req);
    db.candidate.consentGranted = Boolean(body.granted);
    audit(
      db.candidate.name,
      body.granted ? 'consent.granted' : 'consent.withdrawn',
      body.granted
        ? 'Candidate agreed to process her evidence for job matching.'
        : 'Candidate withdrew consent. Sharing stops.',
    );
    await saveDb();
    return send(res, 200, { ok: true, state: viewState() });
  }

  // Candidate adds an evidence item.
  if (req.method === 'POST' && url.pathname === '/api/evidence') {
    if (!requireConsent(res)) return;
    const body = await readBody(req);
    const title = String(body.title || '').trim();
    const competencyIds = Array.isArray(body.competencyIds) ? body.competencyIds : [];
    const proficiency = Number(body.proficiency);
    const link = String(body.link || '').trim();

    if (title.length < 3) return fail(res, 400, 'Give the evidence a title of at least 3 characters.');
    if (!competencyIds.length) return fail(res, 400, 'Choose at least one competency.');
    const unknown = competencyIds.filter((id) => !db.competencies.some((c) => c.id === id));
    if (unknown.length) return fail(res, 400, 'Unknown competency id.');
    if (![1, 2, 3].includes(proficiency)) return fail(res, 400, 'Level must be 1, 2 or 3.');
    if (link && !/^https?:\/\//i.test(link)) return fail(res, 400, 'A link must start with http or https.');

    const item = {
      id: nextId('ev'),
      candidateId: db.candidate.id,
      title,
      type: String(body.type || 'Work sample'),
      link,
      competencyIds,
      proficiency,
      // A link or file means "supported". Nothing attached stays "claimed".
      trust: link ? 'supported' : 'claimed',
      createdAt: new Date().toISOString(),
      expiresAt: null,
      aiUseDeclaration: String(body.aiUseDeclaration || 'Not stated'),
      assessments: [],
    };
    db.evidence.unshift(item);
    audit(db.candidate.name, 'evidence.added', `${title} (${competencyIds.join(', ')}), ${item.trust}.`);
    await saveDb();
    return send(res, 201, { ok: true, state: viewState() });
  }

  // Assessor reviews an evidence item.
  if (req.method === 'POST' && parts[1] === 'evidence' && parts[3] === 'assess') {
    const evidence = db.evidence.find((e) => e.id === parts[2]);
    if (!evidence) return fail(res, 404, 'Evidence not found.');
    const body = await readBody(req);
    const assessor = db.assessors.find((a) => a.id === body.assessorId);
    if (!assessor) return fail(res, 400, 'Choose an assessor.');
    // Conflict check: an assessor may not review the candidate they teach or employ.
    if (evidence.candidateId === assessor.id) return fail(res, 403, 'Assessors cannot review their own evidence.');

    const result = levelFromScores(db.rubric, body.scores || {});
    if (!result) return fail(res, 400, 'Score all rubric criteria from 1 to 4.');
    const feedback = String(body.feedback || '').trim();
    if (feedback.length < 10) return fail(res, 400, 'Give feedback of at least 10 characters.');

    evidence.assessments.push({
      id: nextId('asmt'),
      assessorId: assessor.id,
      rubricId: db.rubric.id,
      scores: body.scores,
      level: result.level,
      mean: result.mean,
      feedback,
      at: new Date().toISOString(),
    });
    evidence.trust = 'assessed';
    evidence.proficiency = result.level;
    audit(assessor.name, 'assessment.recorded', `${evidence.title}: level ${result.level} (mean ${result.mean}).`);
    await saveDb();
    return send(res, 200, { ok: true, state: viewState() });
  }

  // Employer edits a requirement.
  if (req.method === 'PATCH' && parts[1] === 'requirements') {
    const requirement = db.requirements.find((r) => r.id === parts[2]);
    if (!requirement) return fail(res, 404, 'Requirement not found.');
    const body = await readBody(req);
    const changed = [];
    if (typeof body.essential === 'boolean' && body.essential !== requirement.essential) {
      requirement.essential = body.essential;
      changed.push(body.essential ? 'essential' : 'desirable');
    }
    if (body.requiredLevel !== undefined) {
      const level = Number(body.requiredLevel);
      if (![1, 2, 3].includes(level)) return fail(res, 400, 'Required level must be 1, 2 or 3.');
      if (level !== requirement.requiredLevel) {
        requirement.requiredLevel = level;
        changed.push(`level ${level}`);
      }
    }
    if (!changed.length) return fail(res, 400, 'No change was sent.');
    requirement.confirmedBy = 'Recruiter';
    requirement.mappingConfidence = 'high';
    audit('Recruiter', 'requirement.edited', `${requirement.label}: ${changed.join(', ')}.`);
    await saveDb();
    return send(res, 200, { ok: true, state: viewState() });
  }

  // Candidate shares chosen evidence with the employer.
  if (req.method === 'POST' && url.pathname === '/api/applications') {
    if (!requireConsent(res)) return;
    const body = await readBody(req);
    const ids = Array.isArray(body.sharedEvidenceIds) ? body.sharedEvidenceIds : [];
    const owned = ids.filter((id) => db.evidence.some((e) => e.id === id));
    if (!owned.length) return fail(res, 400, 'Choose at least one evidence item to share.');

    const application = {
      id: nextId('app'),
      jobId: db.jobs[0].id,
      candidateId: db.candidate.id,
      sharedEvidenceIds: owned,
      submittedAt: new Date().toISOString(),
      withdrawn: false,
      decision: null,
      disputes: [],
    };
    db.applications.push(application);
    audit(db.candidate.name, 'application.submitted', `Shared ${owned.length} evidence item(s) with Harbour Bay Logistics.`);
    await saveDb();
    return send(res, 201, { ok: true, state: viewState() });
  }

  if (req.method === 'POST' && parts[1] === 'applications' && parts[3] === 'decision') {
    const application = db.applications.find((a) => a.id === parts[2]);
    if (!application) return fail(res, 404, 'Application not found.');
    if (!application.sharedEvidenceIds.length) return fail(res, 409, 'Nothing is shared for this application.');
    const body = await readBody(req);
    const outcome = body.outcome;
    if (!['shortlist', 'decline'].includes(outcome)) return fail(res, 400, 'Outcome must be shortlist or decline.');
    const reason = String(body.reason || '').trim();
    if (reason.length < 10) {
      return fail(res, 400, 'A person must record a reason of at least 10 characters.');
    }
    application.decision = {
      outcome,
      reason,
      decidedBy: String(body.decidedBy || 'Recruiter'),
      at: new Date().toISOString(),
    };
    audit(application.decision.decidedBy, `decision.${outcome}`, `${db.jobs[0].title}: ${reason}`);
    await saveDb();
    return send(res, 200, { ok: true, state: viewState() });
  }

  if (req.method === 'POST' && parts[1] === 'applications' && parts[3] === 'disputes') {
    const application = db.applications.find((a) => a.id === parts[2]);
    if (!application) return fail(res, 404, 'Application not found.');
    const body = await readBody(req);
    const reason = String(body.reason || '').trim();
    if (reason.length < 10) return fail(res, 400, 'Say what is wrong in at least 10 characters.');
    application.disputes.push({ id: nextId('dsp'), reason, at: new Date().toISOString(), status: 'open' });
    audit(db.candidate.name, 'dispute.raised', reason);
    await saveDb();
    return send(res, 200, { ok: true, state: viewState() });
  }

  return fail(res, 404, 'Unknown endpoint.');
}

async function serveStatic(req, res, url) {
  const requested = url.pathname === '/' ? '/index.html' : url.pathname;
  const filePath = path.join(PUBLIC_DIR, path.normalize(requested).replace(/^([/\\])+/, ''));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  try {
    const data = await fs.readFile(filePath);
    res.writeHead(200, {
      'content-type': MIME[path.extname(filePath)] || 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    res.end(data);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
      return;
    }
    await serveStatic(req, res, url);
  } catch (error) {
    console.error(`${dayStamp()} ${req.method} ${url.pathname}:`, error.message);
    if (!res.headersSent) fail(res, 400, error.message || 'Request failed.');
  }
});

await loadDb();
server.listen(PORT, () => {
  console.log(`Competency evidence prototype: http://localhost:${PORT}`);
});
