import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, Search } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import type { DeliverableTreeItem } from '../types/retinacare';

export const DeliverablesExplorer: React.FC = () => {
  const [files, setFiles] = useState<DeliverableTreeItem[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('README.md');
  const [content, setContent] = useState<string>('');
  const [filter, setFilter] = useState('');
  const [groupFilter, setGroupFilter] = useState('All');
  const [loadingFile, setLoadingFile] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    apiClient.getDeliverableTree().then((res) => {
      setFiles(res.files);
      if (res.files.length > 0) {
        loadFile(res.files[0].path);
      }
    });
  }, []);

  const loadFile = async (filePath: string) => {
    setSelectedPath(filePath);
    setLoadingFile(true);
    try {
      const res = await apiClient.getDeliverableFile(filePath);
      setContent(res.content);
    } finally {
      setLoadingFile(false);
    }
  };

  const groups = useMemo(() => {
    const set = new Set(files.map((f) => f.group));
    return ['All', ...Array.from(set)];
  }, [files]);

  const filteredFiles = useMemo(() => {
    return files.filter((f) => {
      if (groupFilter !== 'All' && f.group !== groupFilter) return false;
      if (filter && !f.path.toLowerCase().includes(filter.toLowerCase())) return false;
      return true;
    });
  }, [files, groupFilter, filter]);

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = () => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = selectedPath.split('/').pop() || 'deliverable.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Sidebar File Tree */}
      <aside className="rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-4">
        <h2 className="text-sm font-bold text-slate-900">Project Deliverables ({files.length} files)</h2>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter file path..."
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs outline-none focus:border-[#0D6E6E] focus:bg-white"
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-1">
          {groups.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroupFilter(g)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                groupFilter === g ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="mt-3 max-h-[540px] divide-y divide-slate-100 overflow-y-auto">
          {filteredFiles.map((f) => {
            const active = selectedPath === f.path;
            return (
              <button
                key={f.path}
                type="button"
                onClick={() => loadFile(f.path)}
                className={`flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-xs transition-colors ${
                  active ? 'bg-teal-50 font-semibold text-[#0D6E6E]' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  <span className="truncate font-mono text-[11px]">{f.path}</span>
                </span>
                <span className="shrink-0 font-mono text-[10px] text-slate-400 tabular-nums">
                  {(f.size / 1024).toFixed(1)}k
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Code Viewer */}
      <section className="flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="font-mono text-xs font-semibold text-slate-900 truncate">{selectedPath}</div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D6E6E] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0A5757] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto bg-slate-950 p-5 text-slate-100 max-h-[620px]">
          {loadingFile ? (
            <p className="text-xs text-slate-400">Loading file...</p>
          ) : (
            <pre className="font-mono text-xs leading-relaxed whitespace-pre">{content}</pre>
          )}
        </div>
      </section>
    </div>
  );
};
