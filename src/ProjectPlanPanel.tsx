import { useEffect, useState } from 'react';
import './ProjectPlanPanel.css';
import { apiFetch } from './cloud';

type Action = { id: string; label: string; command: string; availability: 'planned' | 'manual'; note: string };
type Detection = { kind: string; title: string; confidence: 'high' | 'medium' | 'low'; evidence: string[]; actions: Action[]; warnings: string[]; fileCount: number; executionEnabled: false };
type Props = { base: string; fileSignature: string; unsaved: boolean; onFixRequest: (prompt: string) => void };

export default function ProjectPlanPanel({ base, fileSignature, unsaved, onFixRequest }: Props) {
  const [info, setInfo] = useState<Detection | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setInfo(null); setError('');
    apiFetch(`${base}/project-type`, { signal: controller.signal })
      .then(async r => {
        const data: Detection | { error: string } = await r.json();
        if (!r.ok) throw new Error('error' in data ? data.error : 'Could not inspect project.');
        return data as Detection;
      })
      .then(value => { if (!controller.signal.aborted) setInfo(value); })
      .catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Detection failed.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [base, fileSignature, revision]);
  function suggestSetup() {
    if (!info) return;
    onFixRequest(`For the current ${info.title} project, propose complete source and configuration files required for a clean build and useful automated tests. Current project evidence: ${info.evidence.join(', ')}. Suggested steps: ${info.actions.map(a => a.command).join('; ')}. Do not run any commands. Make changes only through the existing review-and-apply proposal workflow.`);
  }
  return <section className="project-plan" aria-label="Project type and build plan">
    <div className="project-plan-header"><div><strong>Project Detection &amp; Build Plan</strong><p>Read-only inspection of saved project files. Project commands are displayed, not executed.</p></div><button type="button" onClick={() => setRevision(i => i + 1)} disabled={loading || unsaved}>{loading ? 'Detecting…' : '↻ Refresh detection'}</button></div>
    {unsaved && <p className="project-plan-warning">Save your open file before refreshing detection.</p>}
    {error && <p className="project-plan-warning" role="alert">{error}</p>}
    {info && <div className="project-plan-result">
      <div className="project-plan-summary"><strong>{info.title}</strong><span>{info.confidence} confidence · {info.fileCount} files</span></div>
      {info.evidence.length > 0 && <p className="project-plan-muted">Detected from: {info.evidence.join(' · ')}</p>}
      {info.actions.length > 0 ? <div className="project-plan-actions">{info.actions.map(a => <div className="project-plan-action" key={a.id}><strong>{a.label}</strong><code>{a.command}</code><p>{a.note}</p></div>)}</div> : <p className="project-plan-muted">No supported build configuration detected yet.</p>}
      {info.warnings.map((warning,i) => <p className="project-plan-warning" key={i}>⚠ {warning}</p>)}
      <div className="project-plan-bottom"><span>Execution disabled · Build/test scripts can run arbitrary code · Requires isolated runner</span><button type="button" disabled={unsaved} onClick={suggestSetup}>✦ Ask AI to prepare build/test files</button></div>
    </div>}
  </section>;
}
