import { suggestionSchema } from './schemas.js';

const ranges = {
  injection_molding: { wall: [1.5, 3], draft: 1, radiusFactor: 0.5 },
  cnc_milling: { wall: [1, 999], draft: 0, radiusFactor: 0.3 },
  sheet_metal: { wall: [0.8, 3], draft: 0, radiusFactor: 1 },
  die_casting: { wall: [1.2, 4], draft: 1, radiusFactor: 0.4 },
  fdm_3d_printing: { wall: [1, 6], draft: 0, radiusFactor: 0.25 }
};

const sev = (score) => (score > 70 ? 'high' : score > 35 ? 'medium' : 'low');
const conf = (score) => (score > 75 ? 'high' : score > 40 ? 'medium' : 'low');
const WALL_IMPACT = { scale: 35, base: 45 };
const RADIUS_IMPACT = { scale: 50, base: 35 };
const DRAFT_IMPACT = { scale: 40, base: 45 };

export function estimateCost(part, technique, qty = 100) {
  const materialRate = {
    injection_molding: 0.18,
    cnc_milling: 0.45,
    sheet_metal: 0.22,
    die_casting: 0.24,
    fdm_3d_printing: 0.55
  }[technique] ?? 0.3;
  const setup = { injection_molding: 1200, cnc_milling: 200, sheet_metal: 100, die_casting: 900, fdm_3d_printing: 20 }[technique] ?? 100;
  const process = { injection_molding: 0.12, cnc_milling: 0.5, sheet_metal: 0.2, die_casting: 0.15, fdm_3d_printing: 0.8 }[technique] ?? 0.2;
  return Number((((setup / Math.max(qty, 1)) + part.volumeCm3 * materialRate + process) * 1.15).toFixed(2));
}

export function estimateFailureRisk(part, technique) {
  let score = 10;
  if (part.wallThickness < 1) score += 35;
  if (part.minRadius < 0.5) score += 20;
  if (technique.includes('molding') && part.draftAngle < 1) score += 25;
  if (part.undercuts > 0 && technique.includes('molding')) score += 20;
  return Math.min(score, 100);
}

export function ruleAnalyze(part, technique) {
  const r = ranges[technique] ?? ranges.cnc_milling;
  const suggestions = [];
  if (part.wallThickness < r.wall[0]) {
    const impact = Math.round((r.wall[0] - part.wallThickness) * WALL_IMPACT.scale + WALL_IMPACT.base);
    suggestions.push({
      id: 's-wall',
      type: 'manufacturability',
      title: 'Increase wall thickness',
      severity: sev(impact),
      impact_score: impact,
      location: { bbox: part.bbox, feature: 'wall' },
      recommended_change: `Increase nominal wall from ${part.wallThickness}mm to at least ${r.wall[0]}mm.`,
      rationale: 'Thin walls increase warp and incomplete fill risk.',
      confidence: conf(impact),
      estimated_cost_delta: 0.05,
      tags: ['wall_thickness']
    });
  }
  const targetRadius = Number((part.wallThickness * r.radiusFactor).toFixed(2));
  if (part.minRadius < targetRadius) {
    const impact = Math.round((targetRadius - part.minRadius) * RADIUS_IMPACT.scale + RADIUS_IMPACT.base);
    suggestions.push({
      id: 's-radius',
      type: 'manufacturability',
      title: 'Increase internal radius',
      severity: sev(impact),
      impact_score: impact,
      location: { bbox: part.bbox, feature: 'edge' },
      recommended_change: `Increase internal radii to ${targetRadius}mm or greater.`,
      rationale: 'Larger radii reduce stress concentration and tool wear.',
      confidence: conf(impact),
      estimated_cost_delta: -0.03,
      tags: ['radius']
    });
  }
  if (r.draft > 0 && part.draftAngle < r.draft) {
    const impact = Math.round((r.draft - part.draftAngle) * DRAFT_IMPACT.scale + DRAFT_IMPACT.base);
    suggestions.push({
      id: 's-draft',
      type: 'manufacturability',
      title: 'Add draft angle',
      severity: sev(impact),
      impact_score: impact,
      location: { bbox: part.bbox, feature: 'face' },
      recommended_change: `Increase draft to at least ${r.draft}° on pull-direction faces.`,
      rationale: 'Low draft causes sticking and ejector damage.',
      confidence: conf(impact),
      estimated_cost_delta: -0.08,
      tags: ['draft']
    });
  }
  if (part.undercuts > 0 && technique.includes('molding')) {
    const impact = Math.min(100, 65 + part.undercuts * 13);
    suggestions.push({
      id: 's-undercut',
      type: 'cost',
      title: 'Reduce undercuts',
      severity: sev(impact),
      impact_score: impact,
      location: { bbox: [20, 20, 0, 10, 10, 5], feature: 'boss' },
      recommended_change: 'Remove or redesign undercuts to avoid side-actions.',
      rationale: 'Undercuts require sliders/lifters and increase mold complexity.',
      confidence: 'high',
      estimated_cost_delta: -0.12,
      tags: ['undercut', 'cost']
    });
  }
  const risk = estimateFailureRisk(part, technique);
  suggestions.push({
    id: 's-risk',
    type: 'failure',
    title: 'Primary process failure risk',
    severity: sev(risk),
    impact_score: risk,
    location: { bbox: part.bbox, feature: 'face' },
    recommended_change: 'Address high-impact manufacturability issues before tooling.',
    rationale: risk > 60 ? 'Current geometry has elevated process-related defect risk.' : 'No major defect hotspots detected.',
    confidence: conf(risk),
    estimated_cost_delta: 0,
    tags: ['failure_risk']
  });

  const assumptions = [
    'Geometry is approximated from simple mesh metrics (bbox, wall, radius).',
    'Cost model uses setup/volume heuristics for 100 parts unless specified.',
    'Material assumed: generic ABS for molding, aluminum for CNC, PLA for FDM.'
  ];
  const sorted = suggestions.sort((a, b) => b.impact_score - a.impact_score);
  return {
    suggestions: sorted,
    assumptions,
    analysis_summary: `Generated ${sorted.length} suggestions using deterministic design rules.`
  };
}

export function validateSuggestionPayload(payload) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.suggestions) || !Array.isArray(payload.assumptions)) {
    return false;
  }
  const required = suggestionSchema.properties.suggestions.items.required;
  return payload.suggestions.every((s) => required.every((k) => k in s));
}
