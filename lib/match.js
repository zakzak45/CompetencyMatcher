// Matching engine. Transparent rules only: required level, evidence level, recency.
// "No evidence" never means "cannot do it".

export const TRUST_LEVELS = ['claimed', 'supported', 'confirmed', 'assessed'];

const TRUST_RANK = { claimed: 0, supported: 1, confirmed: 2, assessed: 3 };

const DAY_MS = 24 * 60 * 60 * 1000;

export function evidenceForCompetency(db, competencyId, allowedIds) {
  return db.evidence
    .filter((item) => item.competencyIds.includes(competencyId))
    .filter((item) => !allowedIds || allowedIds.has(item.id));
}

function describeEvidence(item, now) {
  const created = Date.parse(item.createdAt);
  const expired = Boolean(item.expiresAt) && Date.parse(item.expiresAt) < now;
  return {
    id: item.id,
    title: item.title,
    type: item.type,
    link: item.link || '',
    trust: item.trust,
    proficiency: item.proficiency,
    assessmentCount: item.assessments.length,
    ageDays: Number.isFinite(created) ? Math.floor((now - created) / DAY_MS) : null,
    expiresAt: item.expiresAt || null,
    expired,
  };
}

function strengthOf(item, requirement) {
  const levelOk = item.proficiency >= requirement.requiredLevel;
  if (item.trust === 'assessed' || item.trust === 'confirmed') {
    return levelOk ? 'meets' : 'partial';
  }
  if (item.trust === 'supported') return 'partial';
  return 'claimed';
}

const STRENGTH_RANK = { meets: 3, partial: 2, claimed: 1, none: 0 };

/**
 * Evaluate one requirement against the evidence a candidate shares.
 * allowedIds: a Set of evidence ids, or null for the candidate's own full view.
 */
export function evaluateRequirement(db, requirement, allowedIds) {
  const now = Date.now();
  const competency = db.competencies.find((c) => c.id === requirement.competencyId);
  const raw = evidenceForCompetency(db, requirement.competencyId, allowedIds);
  const items = raw.map((item) => describeEvidence(item, now));
  const live = items.filter((item) => !item.expired);
  const reasons = [];

  let strength = 'none';
  let best = null;

  if (live.length > 0) {
    const ranked = [...live].sort(
      (a, b) =>
        TRUST_RANK[b.trust] - TRUST_RANK[a.trust] ||
        b.proficiency - a.proficiency ||
        (a.ageDays ?? 0) - (b.ageDays ?? 0),
    );
    best = ranked[0];
    strength = strengthOf(best, requirement);
  }

  if (strength === 'none' && items.length > 0) {
    reasons.push('All evidence for this competency is past its expiry date. Review it before you rely on it.');
  }
  if (!items.length) {
    reasons.push('No evidence is shared for this competency. This does not mean the candidate cannot do it.');
  }
  if (best) {
    const trustText = {
      claimed: 'claimed by the candidate, with no work sample attached',
      supported: 'supported by a work sample, not yet reviewed by an assessor',
      confirmed: 'confirmed by the issuer of the document',
      assessed: 'assessed by a qualified reviewer against a rubric',
    }[best.trust];
    reasons.push(`Strongest item is ${trustText}.`);
    if (best.proficiency >= requirement.requiredLevel) {
      reasons.push(`Shows level ${best.proficiency}, which meets the level ${requirement.requiredLevel} needed.`);
    } else {
      reasons.push(`Shows level ${best.proficiency}, below the level ${requirement.requiredLevel} needed.`);
    }
    if (best.ageDays !== null && best.ageDays > 540) {
      reasons.push(`Evidence is ${best.ageDays} days old. Ask for something more recent.`);
    }
  }

  return {
    requirementId: requirement.id,
    competencyId: requirement.competencyId,
    competencyName: competency ? competency.name : requirement.competencyId,
    label: requirement.label,
    essential: requirement.essential,
    requiredLevel: requirement.requiredLevel,
    mappingConfidence: requirement.mappingConfidence,
    strength,
    reasons,
    evidence: items.sort((a, b) => STRENGTH_RANK[strengthOf(b, requirement)] - STRENGTH_RANK[strengthOf(a, requirement)]),
    unknown: strength === 'none',
  };
}

export function buildMatch(db, job, allowedIds) {
  const requirements = db.requirements.filter((r) => r.jobId === job.id);
  const results = requirements.map((r) => evaluateRequirement(db, r, allowedIds));

  const tally = (essentialOnly) => {
    const set = results.filter((r) => (essentialOnly ? r.essential : !r.essential));
    return {
      total: set.length,
      meets: set.filter((r) => r.strength === 'meets').length,
      partial: set.filter((r) => r.strength === 'partial').length,
      claimed: set.filter((r) => r.strength === 'claimed').length,
      none: set.filter((r) => r.strength === 'none').length,
    };
  };

  const essential = tally(true);
  const desirable = tally(false);
  const gaps = results.filter((r) => r.essential && r.strength !== 'meets').map((r) => r.requirementId);

  return {
    jobId: job.id,
    jobTitle: job.title,
    requirements: results,
    essential,
    desirable,
    gaps,
    statement:
      `${essential.meets} of ${essential.total} essential requirements have assessed or confirmed evidence. ` +
      `${essential.partial} are partly shown and ${essential.none} have no evidence. ` +
      'A person must review this before any decision.',
  };
}
