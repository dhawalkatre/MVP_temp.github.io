export const parts = {
  bracket01: {
    id: 'bracket01',
    name: 'L-Bracket',
    technique: 'injection_molding',
    bbox: [0, 0, 0, 80, 60, 8],
    wallThickness: 1.2,
    minRadius: 0.4,
    draftAngle: 0.2,
    undercuts: 1,
    volumeCm3: 18,
    features: [
      { id: 'f1', kind: 'wall', value: 1.2, location: [0, 0, 0, 80, 60, 2] },
      { id: 'f2', kind: 'edge', value: 0.4, location: [0, 0, 0, 80, 2, 8] },
      { id: 'f3', kind: 'undercut', value: 1, location: [20, 20, 0, 10, 10, 5] }
    ]
  },
  panel01: {
    id: 'panel01',
    name: 'Sheet Panel',
    technique: 'sheet_metal',
    bbox: [0, 0, 0, 120, 90, 2],
    wallThickness: 0.8,
    minRadius: 0.6,
    draftAngle: 0,
    undercuts: 0,
    bends: 5,
    volumeCm3: 12,
    features: [{ id: 'f4', kind: 'wall', value: 0.8, location: [0, 0, 0, 120, 90, 2] }]
  }
};

export const comments = [];
