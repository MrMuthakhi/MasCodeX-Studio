import { useState } from "react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

function downloadText(name: string, content: string, mime = "text/plain") {
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
  const link = document.createElement("a"); link.href = url; link.download = name; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export default function CodePanel({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() { try { await navigator.clipboard.writeText(code); setCopied(true); window.setTimeout(() => setCopied(false), 1500); } catch { setCopied(false); } }
  const extension: Record<string, string> = { javascript: "js", typescript: "ts", python: "py", java: "java", jsx: "jsx", tsx: "tsx", bash: "sh", shell: "sh", sql: "sql", css: "css", html: "html", json: "json", csv: "csv", markdown: "md", cpp: "cpp", c: "c", dart: "dart" };
  function saveCode() { downloadText(`MasCodeX-code.${extension[language.toLowerCase()] || language.toLowerCase().replace(/[^a-z0-9]/g, "") || "txt"}`, code); }
  return <div className="code-container"><div className="code-header"><span>{language || "Code"}</span><div><button type="button" onClick={copy}>{copied ? "Copied ✓" : "Copy code"}</button><button type="button" onClick={saveCode}>Save file ↓</button></div></div><SyntaxHighlighter language={language || "text"} style={oneDark} customStyle={{ margin: 0, padding: 16, borderRadius: "0 0 10px 10px" }} wrapLongLines>{code}</SyntaxHighlighter></div>;
}
