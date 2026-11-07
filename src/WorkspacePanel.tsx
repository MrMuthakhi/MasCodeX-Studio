import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import "./WorkspacePanel.css";
import ChecksPanel from "./ChecksPanel";
import ProjectPlanPanel from "./ProjectPlanPanel";
import { apiFetch } from "./cloud";

type FileInfo = { path: string; bytes: number };
type ProposedFile = { path: string; content: string; reason: string };
type Proposal = { summary: string; files: ProposedFile[]; referencedFiles: number; totalFiles: number };
type Props = { projectId: string; projectName: string; projectNotes: string; personalNotes: string; onDirtyChange: (dirty: boolean) => void };

const FILE_EXTENSIONS = ".java,.kt,.js,.jsx,.ts,.tsx,.py,.html,.css,.scss,.json,.sql,.c,.cpp,.h,.hpp,.ino,.dart,.php,.md,.txt,.csv,.xml,.yml,.yaml,.sh,.gradle,.properties,.toml,.vue,.svelte,.go,.rs,.rb,.swift";

async function api<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await apiFetch(endpoint, options);
  const body: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = body && typeof body === "object" && "error" in body ? String(body.error) : `Request failed (${response.status})`;
    throw new Error(error);
  }
  return body as T;
}

export default function WorkspacePanel({ projectId, projectName, projectNotes, personalNotes, onDirtyChange }: Props) {
  const base = `/api/workspace/${encodeURIComponent(projectId)}`;
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [saved, setSaved] = useState("");
  const [query, setQuery] = useState("");
  const [task, setTask] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const [previewOriginal, setPreviewOriginal] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const uploadRef = useRef<HTMLInputElement>(null);
  const modified = content !== saved;
  useEffect(() => { onDirtyChange(modified); return () => onDirtyChange(false); }, [modified, onDirtyChange]);
  useEffect(() => { const warn = (event: BeforeUnloadEvent) => { if (modified) { event.preventDefault(); event.returnValue = ""; } }; window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn); }, [modified]);

  const reload = useCallback(async () => {
    const result = await api<{ files: FileInfo[] }>(`${base}/files`);
    setFiles(result.files);
  }, [base]);

  useEffect(() => {
    let cancelled = false;
    setSelected(null); setContent(""); setSaved(""); setProposal(null); setPreview(null); setError(""); setStatus("");
    void api<{ files: FileInfo[] }>(`${base}/files`).then(value => { if (!cancelled) setFiles(value.files); }).catch(e => { if (!cancelled) setError(String(e)); });
    return () => { cancelled = true; };
  }, [base]);

  async function openFile(path: string) {
    if (modified && !window.confirm("Discard unsaved changes to the current file?")) return;
    setBusy(true); setError("");
    try {
      const result = await api<{ content: string }>(`${base}/file?path=${encodeURIComponent(path)}`);
      setSelected(path); setContent(result.content); setSaved(result.content); setStatus("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not open file."); }
    finally { setBusy(false); }
  }
  async function saveFile() {
    if (!selected) return;
    setBusy(true); setError("");
    try {
      await api(`${base}/file`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: selected, content }) });
      setSaved(content); await reload(); setStatus(`Saved ${selected}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Save failed."); }
    finally { setBusy(false); }
  }
  async function createFile() {
    if (modified && !window.confirm("Discard unsaved changes?")) return;
    const path = window.prompt("Relative file path (folders allowed), e.g. src/App.tsx:")?.trim();
    if (!path) return;
    if (files.some(file => file.path === path)) { setError("That file already exists. Select it instead."); return; }
    setBusy(true); setError("");
    try {
      await api(`${base}/file`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path, content: "" }) });
      await reload(); setSelected(path); setContent(""); setSaved(""); setStatus(`Created ${path}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create file."); }
    finally { setBusy(false); }
  }
  async function deleteFile() {
    if (!selected || !window.confirm(`Delete ${selected} from this project? This cannot be undone.`)) return;
    setBusy(true); setError("");
    try {
      await api(`${base}/file?path=${encodeURIComponent(selected)}`, { method: "DELETE" });
      setSelected(null); setContent(""); setSaved(""); await reload(); setStatus("File deleted.");
    } catch (e) { setError(e instanceof Error ? e.message : "Delete failed."); }
    finally { setBusy(false); }
  }
  async function importFiles(e: ChangeEvent<HTMLInputElement>) {
    const uploads = Array.from(e.target.files || []); e.target.value = "";
    if (!uploads.length) return;
    if (!window.confirm(`Import ${uploads.length} text files? Existing files with matching names will be overwritten.`)) return;
    setBusy(true); setError("");
    let count = 0;
    try {
      for (const file of uploads) {
        const path = file.webkitRelativePath || file.name;
        if (file.size > 80_000) throw new Error(`${file.name}: maximum 80 KB per file.`);
        const text = await file.text();
        if (text.includes("\0")) throw new Error(`${file.name} appears to be binary.`);
        await api(`${base}/file`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path, content: text }) });
        count++;
      }
      await reload(); setStatus(`Imported ${count} files.`);
    } catch (e) { await reload(); setError(`${count} files imported before error: ${e instanceof Error ? e.message : "Import failed"}`); }
    finally { setBusy(false); }
  }
  async function exportZip() {
    setBusy(true); setError("");
    try {
      const response = await apiFetch(`${base}/export`);
      if (!response.ok) throw new Error("Unable to export project ZIP.");
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");anchor.href=url;anchor.download=`MasCodeX-${projectId}.zip`;anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { setError(e instanceof Error ? e.message : "Export failed."); }
    finally { setBusy(false); }
  }
  async function generate() {
    if (!task.trim()) { setError("Describe what you want MasCodeX to build or change."); return; }
    setAiBusy(true); setProposal(null); setPreview(null); setError(""); setStatus("");
    try {
      const result = await api<Proposal>(`${base}/propose`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ task, projectNotes, personalNotes }) });
      setProposal(result); setChosen(result.files.map(f => f.path)); setPreview(result.files[0]?.path || null);
      if (result.files[0]) await loadPreview(result.files[0].path);
      setStatus("Proposal generated. Review the files, then choose Apply selected changes.");
    } catch (e) { setError(e instanceof Error ? e.message : "AI proposal failed."); }
    finally { setAiBusy(false); }
  }
  async function loadPreview(path: string) {
    setPreview(path); setPreviewOriginal("");
    try {
      const data = await api<{ content: string }>(`${base}/file?path=${encodeURIComponent(path)}`);
      setPreviewOriginal(data.content);
    } catch { setPreviewOriginal(""); }
  }
  async function apply() {
    if (!proposal || !chosen.length) return;
    if (modified && !window.confirm("Applying an AI change may overwrite your unsaved editor changes. Continue?")) return;
    if (!window.confirm(`Write ${chosen.length} proposed files into ${projectName}? Review generated code before running it.`)) return;
    setBusy(true); setError("");
    const updated: string[] = [];
    try {
      for (const file of proposal.files.filter(f => chosen.includes(f.path))) {
        await api(`${base}/file`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: file.path, content: file.content }) });
        updated.push(file.path);
      }
      await reload();
      if (selected && updated.includes(selected)) {
        const updatedContent = proposal.files.find(f => f.path === selected)?.content || "";
        setContent(updatedContent); setSaved(updatedContent);
      }
      setProposal(null); setPreview(null); setStatus(`Applied ${updated.length} file changes. Export ZIP or inspect files before running.`);
    } catch (e) { await reload(); setError(`Applied ${updated.length} files; remaining changes were not applied: ${e instanceof Error ? e.message : "Unknown error"}`); }
    finally { setBusy(false); }
  }
  const matching = files.filter(f => f.path.toLowerCase().includes(query.toLowerCase()));
  const viewed = proposal?.files.find(f => f.path === preview);
  return <section className="workspace-shell" aria-label="Project file workspace">
    <header className="workspace-title"><div><span className="workspace-eyebrow">PROJECT FILE WORKSPACE · SAVED TO YOUR CLOUD ACCOUNT</span><h2>{projectName}</h2><p>Manage source files, build with AI, review changes, and export a runnable project ZIP.</p></div><button onClick={exportZip} disabled={busy}>↓ Export project ZIP</button></header>
    {error && <div className="ws-alert ws-error" role="alert">{error}<button onClick={() => setError("")}>×</button></div>}
    {status && <div className="ws-alert ws-success">{status}<button onClick={() => setStatus("")}>×</button></div>}
    <div className="workspace-layout">
      <aside className="workspace-files"><div className="workspace-files-heading"><strong>Files</strong><span>{files.length}</span></div><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Find files…" aria-label="Filter files" /><div className="workspace-file-actions"><button onClick={() => void createFile()} disabled={busy}>+ New file</button><button onClick={() => uploadRef.current?.click()} disabled={busy}>↑ Import files</button><input type="file" ref={uploadRef} multiple accept={FILE_EXTENSIONS} hidden onChange={e => void importFiles(e)}/></div><div className="workspace-file-list">{matching.length ? matching.map(file => <button key={file.path} type="button" className={selected === file.path ? "selected" : ""} onClick={() => void openFile(file.path)} disabled={busy}><span>▤</span><span className="file-path" title={file.path}>{file.path}</span></button>) : <p>No files yet. Add a file or ask AI to create a project.</p>}</div><small>Text files only · 80 KB per file · 250 files per project</small></aside>
      <div className="workspace-main">
        <div className="workspace-editor"><div className="workspace-editor-top"><strong>{selected || "Select a file to edit"}</strong><span>{selected ? (modified ? "● Unsaved" : "Saved") : ""}</span><div className="workspace-editor-actions"><button onClick={() => void saveFile()} disabled={!selected || !modified || busy}>Save</button><button className="danger" onClick={() => void deleteFile()} disabled={!selected || busy}>Delete</button></div></div>{selected ? <textarea className="workspace-code-editor" spellCheck={false} value={content} onChange={e => setContent(e.target.value)} aria-label={`Edit ${selected}`}/> : <div className="workspace-editor-empty"><span>⌘</span><h3>Your project files live here</h3><p>Create `src/App.tsx`, `package.json`, `README.md`, or ask MasCodeX to generate the files for you.</p></div>}</div>
        <ProjectPlanPanel base={base} fileSignature={files.map(f => `${f.path}:${f.bytes}`).join('|')} unsaved={modified} onFixRequest={prompt => { setTask(prompt); setStatus("Build/test files request prepared. Review the AI Builder prompt below."); }} />
        <ChecksPanel base={base} unsaved={modified} onFixRequest={prompt => { setTask(prompt); setStatus("AI fix request prepared. Review it below and click Generate file changes."); }} />
        <div className="ws-alert">Cloud mode: project builds and interactive Java execution remain available only in the local Docker edition. Download the ZIP to compile or run locally.</div>
        <div className="workspace-ai"><div className="workspace-ai-heading"><div><strong>✦ AI Project Builder</strong><p>Describe a complete application or changes to the selected project. AI only proposes edits until you approve them.</p></div></div><textarea value={task} onChange={e => setTask(e.target.value)} placeholder="Example: Build a React TypeScript technician overtime app with staff submissions, manager approval, a dashboard, and a README. Generate all required source files." maxLength={8000} rows={3} /><div className="workspace-ai-actions"><span>Uses project notes and up to 55 KB of current source context.</span><button onClick={() => void generate()} disabled={aiBusy || busy || !task.trim()}>{aiBusy ? "Generating proposal…" : "✦ Generate file changes"}</button></div></div>
        {proposal && <div className="workspace-proposal"><header><div><h3>Proposed changes — review before applying</h3><p>{proposal.summary}</p><small>Referenced {proposal.referencedFiles} of {proposal.totalFiles} existing files. AI output may require manual corrections.</small></div><button onClick={() => { setProposal(null); setPreview(null); }}>Discard</button></header><div className="workspace-proposal-grid"><div className="workspace-proposal-list">{proposal.files.map(file => <div key={file.path} className={preview === file.path ? "active" : ""}><label><input type="checkbox" checked={chosen.includes(file.path)} onChange={e => setChosen(old => e.target.checked ? [...old, file.path] : old.filter(path => path !== file.path))}/><span title={file.reason}>{file.path}</span></label><button onClick={() => void loadPreview(file.path)}>Preview</button></div>)}</div><div className="workspace-proposal-preview"><strong>{viewed?.path || "Choose a file"}</strong><p>{viewed?.reason}</p>{viewed && <><details><summary>Existing version ({previewOriginal.length.toLocaleString()} characters)</summary><pre>{previewOriginal || "(New file)"}</pre></details><label>Proposed file content</label><pre>{viewed.content}</pre></>}</div></div><footer><span>{chosen.length} files selected</span><button disabled={busy || !chosen.length} onClick={() => void apply()}>{busy ? "Applying…" : "✓ Apply selected changes"}</button></footer></div>}
      </div>
    </div>
  </section>;
}
