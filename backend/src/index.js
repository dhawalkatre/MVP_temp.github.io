import express from 'express';
import cors from 'cors';
import { comments, parts } from './data.js';
import { estimateCost, estimateFailureRisk, ruleAnalyze, validateSuggestionPayload } from './analyzer.js';
import { generateSuggestionsWithLLM } from './llm.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_, res) => res.json({ ok: true }));
app.get('/part/:id', (req, res) => {
  const part = parts[req.params.id];
  if (!part) return res.status(404).json({ error: 'part_not_found' });
  res.json(part);
});

app.post('/analyze', async (req, res) => {
  const { partId, technique, qty = 100, part: adHocPart } = req.body || {};
  const basePart = adHocPart || parts[partId];
  if (!basePart || !technique) return res.status(400).json({ error: 'part_and_technique_required' });

  const fallback = ruleAnalyze(basePart, technique);
  const llm = await generateSuggestionsWithLLM({ part: basePart, technique, fallback });
  const analysis = validateSuggestionPayload(llm) ? llm : fallback;
  const estimatedCostPerPart = estimateCost(basePart, technique, qty);
  const failureRiskScore = estimateFailureRisk(basePart, technique);

  res.json({
    partId: basePart.id || 'uploaded',
    technique,
    estimated_cost_per_part: estimatedCostPerPart,
    failure_risk: {
      score: failureRiskScore,
      confidence: failureRiskScore > 65 ? 'high' : failureRiskScore > 40 ? 'medium' : 'low',
      rationale: 'Combined from wall thickness, radius, draft, and undercut checks.'
    },
    ...analysis
  });
});

app.post('/comment', (req, res) => {
  const { partId, text, parentId = null } = req.body || {};
  if (!partId || !text) return res.status(400).json({ error: 'partId_and_text_required' });
  const c = { id: `c${comments.length + 1}`, partId, parentId, author: 'user', text };
  comments.push(c);
  const assistant = {
    id: `c${comments.length + 1}`,
    partId,
    parentId: c.id,
    author: 'assistant',
    text: `Acknowledged: ${text}. Action: prioritize changes with highest impact score first.`
  };
  comments.push(assistant);
  const action_items = comments
    .filter((x) => x.partId === partId && x.author === 'user')
    .slice(-5)
    .map((x) => `Review: ${x.text}`);
  res.json({ thread: [c, assistant], action_items });
});

const port = Number(process.env.PORT || 3001);
app.listen(port, () => console.log(`backend running on http://localhost:${port}`));
