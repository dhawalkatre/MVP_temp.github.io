export const suggestionSchema = {
  type: 'object',
  required: ['suggestions', 'assumptions', 'analysis_summary'],
  properties: {
    suggestions: {
      type: 'array',
      items: {
        type: 'object',
        required: [
          'id',
          'type',
          'title',
          'severity',
          'impact_score',
          'location',
          'recommended_change',
          'rationale',
          'confidence',
          'estimated_cost_delta',
          'tags'
        ]
      }
    },
    assumptions: { type: 'array', items: { type: 'string' } },
    analysis_summary: { type: 'string' }
  }
};

export const dataSchemas = {
  Part: { id: 'string', name: 'string', technique: 'string', bbox: '[x,y,z,w,h,d]', features: 'Feature[]' },
  Feature: { id: 'string', kind: 'wall|edge|face|hole|boss|undercut', value: 'number', location: 'bbox tuple' },
  Suggestion: { id: 'string', type: 'manufacturability|cost|failure', severity: 'low|medium|high', impact_score: '0-100' },
  Comment: { id: 'string', partId: 'string', parentId: 'string|null', author: 'user|assistant', text: 'string' }
};

export const llmSystemPrompt = 'You are a manufacturability assistant. Return JSON only, following schema exactly. Rank suggestions by impact_score desc. Use concise rationale and include assumptions.';
