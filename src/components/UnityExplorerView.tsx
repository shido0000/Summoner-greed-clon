import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FileText, Search } from 'lucide-react';
import { ALL_UNITY_FILES, UNITY_PHASES } from '../unity-docs';
import { UnityDocFile } from '../unity-docs/types';
import { triggerDownload } from '../unity-docs/zipBuilder';

interface UnityExplorerViewProps {
  onDownloadZip: () => void;
}

const CSHARP_KEYWORDS = new Set([
  'using', 'namespace', 'public', 'private', 'protected', 'static', 'class', 'struct',
  'enum', 'interface', 'void', 'return', 'new', 'if', 'else', 'for', 'foreach', 'in',
  'while', 'switch', 'case', 'break', 'continue', 'try', 'catch', 'null', 'true', 'false',
  'bool', 'int', 'float', 'long', 'string', 'var', 'readonly', 'const', 'where', 'this',
  'out', 'yield', 'is', 'override',
]);

/** Resaltado seguro en React sin dangerouslySetInnerHTML */
function renderHighlightedLine(line: string, lineIndex: number) {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('//')) {
    return (
      <span key={lineIndex} className="text-[#6F877A]">
        {line}
      </span>
    );
  }

  // Tokenizar preservando strings, comentarios al final, atributos e identificadores
  const tokens: { text: string; className?: string }[] = [];
  let i = 0;
  while (i < line.length) {
    if (line[i] === '/' && line[i + 1] === '/') {
      tokens.push({ text: line.slice(i), className: 'text-[#6F877A]' });
      break;
    }
    if (line[i] === '"') {
      let j = i + 1;
      while (j < line.length && (line[j] !== '"' || line[j - 1] === '\\')) j++;
      tokens.push({ text: line.slice(i, j + 1), className: 'text-[#9AD1A0]' });
      i = j + 1;
      continue;
    }
    if (line[i] === '[') {
      const close = line.indexOf(']', i);
      if (close !== -1 && (i === 0 || /^\s+$/.test(line.slice(0, i)))) {
        tokens.push({ text: line.slice(i, close + 1), className: 'text-[#D4B06A]' });
        i = close + 1;
        continue;
      }
    }
    const wordMatch = line.slice(i).match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (wordMatch) {
      const w = wordMatch[0];
      if (CSHARP_KEYWORDS.has(w)) {
        tokens.push({ text: w, className: 'text-[#7AB8F5]' });
      } else if (/^[A-Z]/.test(w)) {
        tokens.push({ text: w, className: 'text-[#E5C07B]' });
      } else {
        tokens.push({ text: w, className: 'text-[#D8DEE6]' });
      }
      i += w.length;
      continue;
    }
    const numMatch = line.slice(i).match(/^\d+(\.\d+)?f?/);
    if (numMatch) {
      tokens.push({ text: numMatch[0], className: 'text-[#E09F6B]' });
      i += numMatch[0].length;
      continue;
    }
    tokens.push({ text: line[i], className: 'text-[#A0ACB8]' });
    i++;
  }

  return (
    <span key={lineIndex}>
      {tokens.map((t, idx) => (
        <span key={idx} className={t.className}>
          {t.text}
        </span>
      ))}
    </span>
  );
}

export function UnityExplorerView({ onDownloadZip }: UnityExplorerViewProps) {
  const [activePhaseId, setActivePhaseId] = useState<number>(1);
  const [query, setQuery] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>(UNITY_PHASES[0].files[0].path);
  const [copied, setCopied] = useState(false);

  const activePhase = UNITY_PHASES.find((p) => p.id === activePhaseId) ?? UNITY_PHASES[0];

  const visibleFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = q ? ALL_UNITY_FILES : activePhase.files;
    if (!q) return pool;
    return pool.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.path.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q)
    );
  }, [activePhase, query]);

  const activeFile: UnityDocFile =
    visibleFiles.find((f) => f.path === selectedPath) ??
    ALL_UNITY_FILES.find((f) => f.path === selectedPath) ??
    visibleFiles[0] ??
    activePhase.files[0];

  const handleSelectPhase = (id: number) => {
    setActivePhaseId(id);
    setQuery('');
    const nextPhase = UNITY_PHASES.find((p) => p.id === id);
    if (nextPhase && nextPhase.files.length > 0) {
      setSelectedPath(nextPhase.files[0].path);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Silenciar si el portapapeles no está disponible
    }
  };

  const handleDownloadSingle = () => {
    const filename = activeFile.path.split('/').pop() || 'script.cs';
    triggerDownload(new Blob([activeFile.code], { type: 'text/plain;charset=utf-8' }), filename);
  };

  const lines = activeFile.code.split('\n');

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8 flex flex-col gap-6">
      {/* Cabecera */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-[#9BA8B4] font-mono tabular-nums">
            Unity 2022 LTS · URP 2D · Android API 24+ · {ALL_UNITY_FILES.length} archivos completos
          </div>
          <h1 className="font-display text-3xl font-bold text-[#EEF1F4] mt-1">
            Código base Unity 2D (Fases 1 a 6)
          </h1>
        </div>
        <button
          onClick={onDownloadZip}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#E5A93C] text-[#0E1318] text-sm font-semibold hover:bg-[#F0B84D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Descargar proyecto (.zip)
        </button>
      </div>

      {/* Selector de Fases 1–6 */}
      <div className="flex items-center gap-1.5 p-1 bg-[#151C24] border border-[#25303C] rounded-lg overflow-x-auto">
        {UNITY_PHASES.map((phase) => (
          <button
            key={phase.id}
            onClick={() => handleSelectPhase(phase.id)}
            className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activePhaseId === phase.id && !query
                ? 'bg-[#263241] text-[#EEF1F4]'
                : 'text-[#8A99A8] hover:text-[#CBD5E1]'
            }`}
          >
            Fase {phase.id}
          </button>
        ))}
      </div>

      {/* Resumen de la fase */}
      <div className="bg-[#151C24] border border-[#25303C] rounded-xl p-5">
        <h2 className="text-base font-semibold text-[#EEF1F4]">{activePhase.name}</h2>
        <p className="text-sm text-[#CBD5E1] mt-1 leading-relaxed">{activePhase.summary}</p>
        {activePhase.notes.length > 0 && (
          <div className="mt-3 pt-3 border-t border-[#222C37] flex flex-col gap-1.5 text-xs text-[#9BA8B4]">
            {activePhase.notes.map((n, i) => (
              <div key={i}>• {n}</div>
            ))}
          </div>
        )}
      </div>

      {/* Explorador IDE: Árbol de archivos + Visor de código */}
      <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-5 items-start">
        <aside className="bg-[#151C24] border border-[#25303C] rounded-xl p-3 flex flex-col gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#738396] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar script en las 6 fases..."
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#0E1318] border border-[#222C37] text-xs text-[#EEF1F4] placeholder-[#64748B] focus:outline-none focus:border-[#E5A93C]"
            />
          </div>

          <div className="flex flex-col gap-1 max-h-[560px] overflow-y-auto pr-1">
            {visibleFiles.map((file) => {
              const selected = file.path === activeFile.path;
              return (
                <button
                  key={file.path}
                  onClick={() => setSelectedPath(file.path)}
                  className={`flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#212B37] text-[#EEF1F4]'
                      : 'text-[#9BA8B4] hover:bg-[#1A222C] hover:text-[#CBD5E1]'
                  }`}
                >
                  {file.language === 'csharp' ? (
                    <FileCode2 className={`w-4 h-4 shrink-0 mt-0.5 ${selected ? 'text-[#E5A93C]' : 'text-[#64748B]'}`} />
                  ) : (
                    <FileText className={`w-4 h-4 shrink-0 mt-0.5 ${selected ? 'text-[#E5A93C]' : 'text-[#64748B]'}`} />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{file.title}</div>
                    <div className="text-[10px] font-mono text-[#738396] truncate mt-0.5">{file.path}</div>
                  </div>
                </button>
              );
            })}
            {visibleFiles.length === 0 && (
              <div className="text-xs text-[#738396] py-6 text-center">No se encontraron archivos.</div>
            )}
          </div>
        </aside>

        {/* Visor de código */}
        <section className="bg-[#0B0F14] border border-[#25303C] rounded-xl overflow-hidden min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#151C24] border-b border-[#25303C]">
            <div className="min-w-0">
              <div className="text-xs font-mono text-[#E5A93C] truncate">{activeFile.path}</div>
              <div className="text-xs text-[#9BA8B4] mt-0.5">{activeFile.description}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#2C3745] bg-[#0E1318] text-xs text-[#CBD5E1] hover:border-[#475569] transition-colors cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#52B788]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>
              <button
                onClick={handleDownloadSingle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#2C3745] bg-[#0E1318] text-xs text-[#CBD5E1] hover:border-[#475569] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Archivo
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[620px] overflow-y-auto p-4 font-mono text-xs leading-6">
            <table className="w-full border-collapse">
              <tbody>
                {lines.map((line, idx) => (
                  <tr key={idx}>
                    <td className="select-none pr-4 text-right text-[#495869] tabular-nums align-top w-10">
                      {idx + 1}
                    </td>
                    <td className="whitespace-pre text-[#D8DEE6]">
                      {activeFile.language === 'csharp' ? renderHighlightedLine(line, idx) : line}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
