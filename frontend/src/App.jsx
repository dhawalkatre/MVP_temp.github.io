import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

const techniques = [
  ['injection_molding', 'Injection Molding'],
  ['cnc_milling', 'CNC Milling'],
  ['sheet_metal', 'Sheet Metal'],
  ['die_casting', 'Die Casting'],
  ['fdm_3d_printing', 'FDM 3D Printing']
];
const DEFAULT_BBOX = [0, 0, 0, 60, 40, 8];
const ROTATION_SPEED = 0.01;
const DEFAULT_IMPORTED_PART = { wallThickness: 1.2, minRadius: 0.5, draftAngle: 1, undercuts: 0, volumeCm3: 8 };

function parseAsciiStlBounds(text) {
  let found = false;
  const mins = [Infinity, Infinity, Infinity];
  const maxs = [-Infinity, -Infinity, -Infinity];
  for (const v of text.matchAll(/vertex\s+([-\d.eE]+)\s+([-\d.eE]+)\s+([-\d.eE]+)/g)) {
    found = true;
    for (let i = 0; i < 3; i += 1) {
      const n = Number(v[i + 1]);
      mins[i] = Math.min(mins[i], n);
      maxs[i] = Math.max(maxs[i], n);
    }
  }
  if (!found) return null;
  return [mins[0], mins[1], mins[2], maxs[0] - mins[0], maxs[1] - mins[1], maxs[2] - mins[2]];
}

export default function App() {
  const mount = useRef();
  const [partId, setPartId] = useState('bracket01');
  const [part, setPart] = useState(null);
  const [technique, setTechnique] = useState('injection_molding');
  const [analysis, setAnalysis] = useState(null);
  const [statuses, setStatuses] = useState({});
  const [comment, setComment] = useState('');
  const [thread, setThread] = useState([]);

  useEffect(() => {
    if (partId === 'uploaded') return;
    fetch(`/api/part/${partId}`).then((r) => r.json()).then((p) => {
      setPart(p);
      setTechnique(p.technique);
      setAnalysis(null);
      setStatuses({});
    });
  }, [partId]);

  useEffect(() => {
    if (!mount.current || !part) return;
    mount.current.innerHTML = '';
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, 1.6, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(640, 400);
    mount.current.appendChild(renderer.domElement);
    const [,,, w, h, d] = part.bbox;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w / 20, h / 20, d / 20), new THREE.MeshNormalMaterial());
    scene.add(mesh);
    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    camera.position.set(4, 3, 5);
    let frame = 0;
    const loop = () => {
      mesh.rotation.y += ROTATION_SPEED;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      cancelAnimationFrame(frame);
      renderer.dispose();
    };
  }, [part]);

  const annotations = useMemo(() => (analysis?.suggestions || []).slice(0, 3), [analysis]);

  const analyze = async () => {
    const r = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ partId: part?.id, technique, qty: 100, part: part?.id === 'uploaded' ? part : undefined })
    });
    setAnalysis(await r.json());
  };

  const sendComment = async () => {
    const r = await fetch('/api/comment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ partId: part?.id || partId, text: comment })
    });
    const data = await r.json();
    setThread((t) => [...t, ...data.thread]);
    setComment('');
  };

  const importPart = async (file) => {
    const txt = await file.text();
    const bbox = file.name.endsWith('.stl') ? parseAsciiStlBounds(txt) : DEFAULT_BBOX;
    setPart({ id: 'uploaded', name: file.name, technique, bbox: bbox || DEFAULT_BBOX, ...DEFAULT_IMPORTED_PART });
    setPartId('uploaded');
    setAnalysis(null);
  };

  return (
    <div className="app">
      <h1>Manufacturability-aware CAD Prototype</h1>
      <div className="layout">
        <section>
          <div className="controls">
            <label>Part:
              <select value={partId} onChange={(e) => setPartId(e.target.value)}>
                <option value="bracket01">L-Bracket</option>
                <option value="panel01">Sheet Panel</option>
                <option value="uploaded">Uploaded</option>
              </select>
            </label>
            <label>Technique:
              <select value={technique} onChange={(e) => setTechnique(e.target.value)}>
                {techniques.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <input type="file" accept=".stl,.step,.stp" onChange={(e) => e.target.files?.[0] && importPart(e.target.files[0])} />
            <button onClick={analyze}>Analyze</button>
          </div>
          <div className="viewerWrap">
            <div ref={mount} />
            <div className="annotations">
              {annotations.map((s, i) => <div key={s.id} style={{ top: `${12 + i * 22}%` }}>• {s.title}</div>)}
            </div>
          </div>
        </section>
        <aside>
          <h3>Change List</h3>
          {(analysis?.suggestions || []).map((s) => (
            <div key={s.id} className="card">
              <b>{s.title}</b> ({s.severity}, impact {s.impact_score})
              <p>{s.recommended_change}</p>
              <button onClick={() => setStatuses({ ...statuses, [s.id]: 'accepted' })}>Accept</button>
              <button onClick={() => setStatuses({ ...statuses, [s.id]: 'rejected' })}>Reject</button>
              <small>Status: {statuses[s.id] || 'pending'}</small>
            </div>
          ))}
          {analysis && <p>Estimated cost/part: €{analysis.estimated_cost_per_part} • Failure risk: {analysis.failure_risk.score}</p>}
          <h3>Threaded Comments</h3>
          <div className="card">
            {thread.map((c) => <p key={c.id}><b>{c.author}:</b> {c.text}</p>)}
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Ask assistant to explain a suggestion..." />
            <button onClick={sendComment} disabled={!comment.trim()}>Post</button>
          </div>
        </aside>
      </div>
    </div>
  );
}
