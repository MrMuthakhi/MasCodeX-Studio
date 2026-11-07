import { useState } from 'react';
import './ChecksPanel.css';
import { apiFetch } from './cloud';

type Issue = { file: string; line: number; column: number; severity: 'error' | 'warning'; message: string };
type Report = { kind: 'syntax' | 'java-compile'; ok: boolean; checked: number; skipped: string[]; issues: Issue[]; summary: string; durationMs: number };
type Props = { base: string; unsaved: boolean; onFixRequest: (prompt: string) => void };

export default function ChecksPanel({ base, unsaved, onFixRequest }: Props) {
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');

  async function run(kind: 'check' | 'compile-java') {
    if (unsaved) { setError('Save the file in the editor before checking the project.'); return; }
    if (kind === 'compile-java' && !window.confirm('Compile trusted Java source files locally with javac? No generated program will be run. Only compile code you trust.')) return;
    setRunning(true); setError(''); setReport(null);
    try {
      const response = await apiFetch(`${base}/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(kind === 'compile-java' ? { confirm: true } : {}) });
      const result: Report | { error: string } = await response.json();
      if (!response.ok) throw new Error('error' in result ? result.error : `Request failed (${response.status})`);
      setReport(result as Report);
    } catch (e) { setError(e instanceof Error ? e.message : 'Check failed.'); }
    finally { setRunning(false); }
  }

  function prepareFix() {
    if (!report) return;
    const details = report.issues.map(i => `${i.file}:${i.line}:${i.column} ${i.severity}: ${i.message}`).join('\n');
    onFixRequest(`Review the current source files and propose corrections for these ${report.kind === 'java-compile' ? 'Java compiler' : 'syntax'} findings. Preserve existing behavior and return complete updated files.\n\n${details || report.summary}`.slice(0, 7500));
  }

  return <section className="ws-checks" aria-label="Build and checks">
    <div className="ws-checks-header"><div><strong>Build &amp; Checks</strong><p>Check saved files. No project commands, tests or generated applications run automatically.</p></div>
      <div className="ws-checks-buttons"><button disabled={running || unsaved} onClick={() => void run('check')}>{running ? 'Checking…' : '✓ Check syntax'}</button></div>
    </div>
    {error && <p className="ws-check-error" role="alert">{error}</p>}
    {report && <div className="ws-check-result">
      <div className="ws-check-result-title"><span className={report.ok ? 'ws-check-pass' : 'ws-check-fail'}>{report.ok ? '✓ Check passed' : '✕ Check needs attention'}</span><span>{report.checked} file(s) · {report.durationMs} ms</span></div>
      <p>{report.summary}</p>
      {report.issues.length > 0 && <div className="ws-check-issues">{report.issues.map((issue, i) => <div key={`${issue.file}-${issue.line}-${i}`}><strong>{issue.file}:{issue.line}:{issue.column}</strong> <span>{issue.severity}</span><p>{issue.message}</p></div>)}</div>}
      {report.skipped.length > 0 && <details><summary>{report.skipped.length} unsupported or unchecked file(s)</summary><pre>{report.skipped.join('\n')}</pre></details>}
      {!report.ok && <button className="ws-check-fix" onClick={prepareFix}>✦ Prepare AI fix request</button>}
    </div>}
    <small>Cloud syntax checks parse JS/TS/JSON only. Java compilation and Docker builds are local-only.</small>
  </section>;
}
