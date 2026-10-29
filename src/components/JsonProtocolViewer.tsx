import React, { useState } from 'react';
import { Terminal, Copy, Check, ChevronDown, ChevronUp, Code2, X } from 'lucide-react';
import { BackendResponseJSON } from '../types/simulado';

interface JsonProtocolViewerProps {
  currentJson: BackendResponseJSON | null;
  lastUserAnswer: string | null;
}

export const JsonProtocolViewer: React.FC<JsonProtocolViewerProps> = ({
  currentJson,
  lastUserAnswer
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!currentJson) return null;

  const jsonString = JSON.stringify(currentJson, null, 2);

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      {/* Small trigger pill in bottom-left */}
      {!isOpen && (
        <div className="fixed bottom-4 left-4 z-30">
          <button
            onClick={() => setIsOpen(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#18181b]/90 border border-zinc-700/80 text-[11px] font-mono text-emerald-400 hover:text-emerald-300 hover:border-emerald-500/50 hover:bg-[#202024] shadow-lg backdrop-blur-md transition-all cursor-pointer"
            title="Abrir inspetor de protocolo JSON"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span className="font-semibold">JSON Protocol:</span>
            <span className="text-zinc-400">{currentJson.status}</span>
          </button>
        </div>
      )}

      {/* Expanded Modal / Drawer */}
      {isOpen && (
        <div className="fixed bottom-4 left-4 z-40 w-full max-w-lg pr-8 sm:pr-0">
          <div className="bg-[#18181b] border border-zinc-800 rounded-2xl shadow-2xl backdrop-blur-xl overflow-hidden ring-1 ring-white/10">
            <div className="p-3 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/60">
              <div className="flex items-center gap-2 text-xs font-mono">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <span className="font-semibold text-emerald-400">Terminal JSON do Backend</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-950/60 text-emerald-400 border border-emerald-800/40">
                  {currentJson.status}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white text-xs transition-colors cursor-pointer"
                  title="Copiar JSON estrito"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copiado!' : 'Copiar'}</span>
                </button>

                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1 text-zinc-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 bg-[#121214] text-xs font-mono max-h-72 overflow-y-auto">
              {lastUserAnswer && (
                <div className="mb-2.5 p-2 rounded-lg bg-zinc-900/80 border border-zinc-800 text-zinc-400 text-[11px] flex items-center justify-between">
                  <span>Último Input do Usuário:</span>
                  <span className="text-blue-400 font-semibold">{lastUserAnswer}</span>
                </div>
              )}

              <pre className="text-emerald-300 overflow-x-auto p-3 rounded-xl bg-zinc-950 border border-zinc-800/60 leading-relaxed text-[11px]">
                {jsonString}
              </pre>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
