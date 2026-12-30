import { Check, Copy, Download, FolderGit2 } from 'lucide-react';
import type { MemoryBankTemplate } from '../../utils/generateur';

interface GenerateurMemoryTabProps {
  templates: MemoryBankTemplate[];
  copiedKey: string | null;
  onCopy: (key: string, content: string, label: string) => void;
  onDownload: (filename: string, content: string, mime?: string) => void;
}

export function GenerateurMemoryTab({
  templates,
  copiedKey,
  onCopy,
  onDownload,
}: GenerateurMemoryTabProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {templates.map((tpl) => {
        const baseName = tpl.filename.split('/').pop() ?? tpl.filename;
        return (
          <div
            key={tpl.filename}
            className="flex flex-col rounded-lg border border-line bg-surface overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-raised px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 min-w-0 font-mono text-xs text-ink">
                <FolderGit2 className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden />
                <span className="truncate">{tpl.filename}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label={`Copier ${baseName}`}
                  onClick={() => onCopy(tpl.filename, tpl.content, baseName)}
                  className="flex h-7 w-7 items-center justify-center rounded border border-line bg-surface text-ink-secondary hover:text-ink"
                >
                  {copiedKey === tpl.filename ? (
                    <Check className="h-3.5 w-3.5 text-accent" aria-hidden />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden />
                  )}
                </button>
                <button
                  type="button"
                  aria-label={`Télécharger ${baseName}`}
                  onClick={() => onDownload(baseName, tpl.content, 'text/markdown;charset=utf-8')}
                  className="flex h-7 w-7 items-center justify-center rounded bg-accent text-accent-ink hover:opacity-90"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden />
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto p-3.5 font-mono text-xs leading-relaxed text-ink-secondary">
              <code>{tpl.content}</code>
            </pre>
          </div>
        );
      })}
    </div>
  );
}
