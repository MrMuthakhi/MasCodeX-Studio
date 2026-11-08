import { useState } from "react";
import { PrismLight as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

// Register only languages MasCodeX commonly displays. Avoid the full Prism bundle.
import javascript from "react-syntax-highlighter/dist/esm/languages/prism/javascript";
import typescript from "react-syntax-highlighter/dist/esm/languages/prism/typescript";
import jsx from "react-syntax-highlighter/dist/esm/languages/prism/jsx";
import tsx from "react-syntax-highlighter/dist/esm/languages/prism/tsx";
import java from "react-syntax-highlighter/dist/esm/languages/prism/java";
import python from "react-syntax-highlighter/dist/esm/languages/prism/python";
import bash from "react-syntax-highlighter/dist/esm/languages/prism/bash";
import sql from "react-syntax-highlighter/dist/esm/languages/prism/sql";
import json from "react-syntax-highlighter/dist/esm/languages/prism/json";
import css from "react-syntax-highlighter/dist/esm/languages/prism/css";
import markup from "react-syntax-highlighter/dist/esm/languages/prism/markup";
import cpp from "react-syntax-highlighter/dist/esm/languages/prism/cpp";
import c from "react-syntax-highlighter/dist/esm/languages/prism/c";
import dart from "react-syntax-highlighter/dist/esm/languages/prism/dart";
import markdown from "react-syntax-highlighter/dist/esm/languages/prism/markdown";

const grammars = {
  javascript, typescript, jsx, tsx, java, python, bash, sql, json, css,
  markup, cpp, c, dart, markdown,
};

for (const [name, grammar] of Object.entries(grammars)) {
  SyntaxHighlighter.registerLanguage(name, grammar);
}

const aliases: Record<string, string> = {
  js: "javascript", node: "javascript", nodejs: "javascript",
  ts: "typescript", py: "python", sh: "bash", shell: "bash",
  zsh: "bash", html: "markup", xml: "markup", svg: "markup",
  h: "c", hpp: "cpp", cxx: "cpp", cc: "cpp",
  md: "markdown", ino: "cpp", arduino: "cpp", flutter: "dart",
};

const extension: Record<string, string> = {
  javascript: "js", typescript: "ts", python: "py", java: "java",
  jsx: "jsx", tsx: "tsx", bash: "sh", shell: "sh", sql: "sql",
  css: "css", html: "html", json: "json", csv: "csv",
  markdown: "md", cpp: "cpp", c: "c", dart: "dart",
};

function downloadText(name: string, content: string, mime = "text/plain") {
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function CodePanel({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);
  const requested = language.toLowerCase().trim();
  const normalized = aliases[requested] || requested;
  const highlightedLanguage = normalized in grammars ? normalized : "text";

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  function saveCode() {
    const suffix = extension[requested] || requested.replace(/[^a-z0-9]/g, "") || "txt";
    downloadText(`MasCodeX-code.${suffix}`, code);
  }

  return (
    <div className="code-container">
      <div className="code-header">
        <span>{language || "Code"}</span>
        <div>
          <button type="button" onClick={() => void copy()}>{copied ? "Copied ✓" : "Copy code"}</button>
          <button type="button" onClick={saveCode}>Save file ↓</button>
        </div>
      </div>
      <SyntaxHighlighter
        language={highlightedLanguage}
        style={oneDark}
        customStyle={{ margin: 0, padding: 16, borderRadius: "0 0 10px 10px" }}
        wrapLongLines
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}
