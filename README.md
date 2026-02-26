# Manufacturability-aware CAD editor prototype

Minimal stack prototype with React+Vite frontend and Node/Express backend.

## Run locally

```bash
cd /home/runner/work/MVP_temp.github.io/MVP_temp.github.io/backend && npm install && npm run dev
cd /home/runner/work/MVP_temp.github.io/MVP_temp.github.io/frontend && npm install && npm run dev
```

Backend: `http://localhost:3001`  
Frontend: `http://localhost:5173`

## API routes
- `GET /part/:id`
- `POST /analyze`
- `POST /comment`

## Data schemas
- `Part`: `{ id, name, technique, bbox, features }`
- `Feature`: `{ id, kind, value, location }`
- `Suggestion`: strict JSON schema in `/backend/src/schemas.js`
- `Comment`: `{ id, partId, parentId, author, text }`

## Heuristic formulas
- Cost/part ≈ `((setup/qty) + volumeCm3*materialRate + processRate) * 1.15`
- Failure risk score sums checks on wall thickness, min radius, draft angle, undercuts.

## Example request (`POST /analyze`)
```json
{
  "partId": "bracket01",
  "technique": "injection_molding",
  "qty": 250
}
```

## Sample response (schema-compliant)
```json
{
  "partId": "bracket01",
  "technique": "injection_molding",
  "estimated_cost_per_part": 5.36,
  "failure_risk": { "score": 75, "confidence": "high", "rationale": "Combined from wall thickness, radius, draft, and undercut checks." },
  "suggestions": [
    {
      "id": "s-undercut",
      "type": "cost",
      "title": "Reduce undercuts",
      "severity": "high",
      "impact_score": 78,
      "location": { "bbox": [20, 20, 0, 10, 10, 5], "feature": "boss" },
      "recommended_change": "Remove or redesign undercuts to avoid side-actions.",
      "rationale": "Undercuts require sliders/lifters and increase mold complexity.",
      "confidence": "high",
      "estimated_cost_delta": -0.12,
      "tags": ["undercut", "cost"]
    }
  ],
  "assumptions": [
    "Geometry is approximated from simple mesh metrics (bbox, wall, radius).",
    "Cost model uses setup/volume heuristics for 100 parts unless specified.",
    "Material assumed: generic ABS for molding, aluminum for CNC, PLA for FDM."
  ],
  "analysis_summary": "Generated 5 suggestions using deterministic design rules."
}
```

## LLM integration
Environment variables:
- `LLM_PROVIDER=openai|anthropic`
- `LLM_API_KEY=...`
- `LLM_MODEL=...` (optional)

If unavailable, analyzer falls back to deterministic rule engine.

### Compact system prompt
`You are a manufacturability assistant. Return JSON only, following schema exactly. Rank suggestions by impact_score desc. Use concise rationale and include assumptions.`

## Tests
```bash
cd /home/runner/work/MVP_temp.github.io/MVP_temp.github.io/backend && npm test
```
