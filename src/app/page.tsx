"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import { Copy, FileJson, Loader2, Play, Settings2, ChevronDown, CheckCircle2, Circle, ArrowRight } from "lucide-react";
import clsx from "clsx";

interface GenerateResponse {
  title: string;
  summary: string;
  specific_answer?: string;
  content_markdown: string;
  timestamps: string[];
  error?: string;
}

const MODELS = [
  { id: "gemini-3-pro-preview", name: "Gemini 3.0 Pro (Preview)", description: "Best implementation for visual analysis" },
  { id: "gemini-2.0-flash", name: "Gemini 2.0 Flash", description: "Fast & cost-effective" },
  { id: "gemini-1.5-pro-latest", name: "Gemini 1.5 Pro", description: "Stable legacy model" },
];

type Step = 'idle' | 'downloading' | 'uploading' | 'processing' | 'generating' | 'complete' | 'error';

interface WorkflowStepProps {
  currentStep: Step;
  stepName: Step;
  label: string;
  icon?: React.ReactNode;
  progress?: number;
}

const WorkflowStep = ({ currentStep, stepName, label, progress }: WorkflowStepProps) => {
  const stepsOrder = ['idle', 'downloading', 'uploading', 'processing', 'generating', 'complete'];
  const currentIndex = stepsOrder.indexOf(currentStep);
  const stepIndex = stepsOrder.indexOf(stepName);

  const isActive = currentStep === stepName;
  const isCompleted = currentIndex > stepIndex || currentStep === 'complete';
  const isPending = currentIndex < stepIndex;

  return (
    <div className={clsx(
      "flex items-center gap-3 p-3 rounded-lg border transition-all duration-300",
      isActive ? "bg-indigo-500/10 border-indigo-500/30 text-indigo-300" :
        isCompleted ? "bg-green-500/5 border-green-500/20 text-green-400" :
          "bg-neutral-900 border-neutral-800 text-neutral-500"
    )}>
      <div className="shrink-0">
        {isActive ? (
          <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
        ) : isCompleted ? (
          <CheckCircle2 className="w-5 h-5 text-green-500" />
        ) : (
          <Circle className="w-5 h-5 text-neutral-700" />
        )}
      </div>
      <div className="flex-1 flex justify-between items-center">
        <span className="font-medium text-sm">{label}</span>
        {isActive && progress !== undefined && stepName === 'downloading' && (
          <span className="text-xs font-mono opacity-80">{progress.toFixed(1)}%</span>
        )}
      </div>
    </div>
  );
};

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [secondaryPrompt, setSecondaryPrompt] = useState("");
  const [model, setModel] = useState(MODELS[0].id);
  const [currentStep, setCurrentStep] = useState<Step>('idle');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [result, setResult] = useState<GenerateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    setCurrentStep('downloading'); // Using 'downloading' state for initial upload
    setUploadProgress(0);
    setError(null);
    setResult(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('modelName', model);
    formData.append('secondaryPrompt', secondaryPrompt);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        body: formData,
      });

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const msg = JSON.parse(line);

            if (msg.type === 'progress') {
              setCurrentStep(msg.step);
              if (msg.step === 'downloading' && typeof msg.progress === 'number') {
                setUploadProgress(msg.progress);
              }
            } else if (msg.type === 'result') {
              setResult(msg.data);
              setCurrentStep('complete');
            } else if (msg.type === 'error') {
              throw new Error(msg.message);
            }
          } catch (e) {
            console.error('Error parsing stream:', e);
          }
        }
      }
    } catch (err: any) {
      setError(err.message);
      setCurrentStep('error');
    }
  };

  const copyToClipboard = () => {
    if (result?.content_markdown) {
      navigator.clipboard.writeText(result.content_markdown);
    }
  };

  const downloadJson = () => {
    if (result) {
      const blob = new Blob([JSON.stringify(result, null, 2)], {
        type: "application/json",
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `vid2doc-${Date.now()}.json`;
      link.click();
    }
  };

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-200 selection:bg-indigo-500/30 font-sans">
      <div className="max-w-5xl mx-auto px-6 py-12 md:py-20">
        {/* Header */}
        <header className="mb-16 text-center space-y-4">
          <div className="inline-flex items-center justify-center p-3 bg-neutral-900 rounded-2xl border border-neutral-800 shadow-xl mb-4 group hover:border-indigo-500/30 transition-colors">
            <div className="w-10 h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center text-indigo-400 group-hover:scale-110 transition-transform">
              <Play size={20} fill="currentColor" className="ml-1" />
            </div>
          </div>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight bg-gradient-to-br from-white to-neutral-500 bg-clip-text text-transparent">
            Vid2Doc Visual Engine
          </h1>
          <p className="text-lg text-neutral-400 max-w-2xl mx-auto">
            Transform technical videos into structured documentation using Gemini's
            native visual understanding. Upload a video file to get started.
          </p>
        </header>

        {/* Input Section */}
        <div className="max-w-2xl mx-auto mb-16 space-y-4">

          {/* Model Selector */}
          <div className="flex justify-end">
            <div className="relative group/select w-64">
              <div className="absolute inset-0 bg-indigo-500/20 rounded-lg blur-sm opacity-0 group-hover/select:opacity-100 transition-opacity" />
              <div className="relative bg-neutral-900 border border-neutral-800 rounded-lg flex items-center px-3 py-2 gap-2 cursor-pointer hover:border-neutral-700 transition-colors">
                <Settings2 size={16} className="text-neutral-500" />
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="bg-transparent border-none text-sm text-neutral-300 focus:ring-0 w-full cursor-pointer appearance-none"
                >
                  {MODELS.map(m => (
                    <option key={m.id} value={m.id} className="bg-neutral-900 text-neutral-300">
                      {m.name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="text-neutral-500 pointer-events-none absolute right-3" />
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
            <div className="relative bg-neutral-900 rounded-xl p-2 border border-neutral-800 shadow-2xl flex flex-col gap-2">
              <div className="flex bg-neutral-950/50 rounded-lg border border-neutral-800/50">
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="flex-1 bg-transparent border-none focus:ring-0 text-white placeholder-neutral-500 px-4 py-3 text-lg file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-500/10 file:text-indigo-400 hover:file:bg-indigo-500/20"
                />
                <button
                  type="submit"
                  disabled={currentStep !== 'idle' && currentStep !== 'complete' && currentStep !== 'error' || !file}
                  className={clsx(
                    "px-8 m-1 rounded-lg font-medium transition-all duration-200 flex items-center gap-2",
                    (currentStep !== 'idle' && currentStep !== 'complete' && currentStep !== 'error')
                      ? "bg-neutral-800 text-neutral-500 cursor-not-allowed"
                      : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20"
                  )}
                >
                  <span>Upload & Generate</span>
                </button>
              </div>

              <div className="px-1 pb-1">
                <input
                  type="text"
                  placeholder="Specific Question / Focus (Optional) - e.g. What is the write speed?"
                  value={secondaryPrompt}
                  onChange={(e) => setSecondaryPrompt(e.target.value)}
                  className="w-full bg-neutral-950/50 rounded-lg border border-neutral-800/50 focus:border-indigo-500/30 focus:ring-0 text-sm text-neutral-300 placeholder-neutral-600 px-4 py-2"
                />
              </div>
            </div>
          </form>

          <div className="text-center text-xs text-neutral-600">
            Using model: <span className="font-mono text-indigo-400">{model}</span>
          </div>

          {/* Workflow Progress */}
          {(currentStep !== 'idle' || error) && (
            <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4 space-y-2 animate-in fade-in slide-in-from-top-4">
              {error ? (
                <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg flex items-center gap-3">
                  <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                  {error}
                </div>
              ) : (
                <>
                  <WorkflowStep currentStep={currentStep} stepName="downloading" label="Uploading to Server" progress={uploadProgress} />
                  <WorkflowStep currentStep={currentStep} stepName="uploading" label="Uploading to Gemini AI" />
                  <WorkflowStep currentStep={currentStep} stepName="processing" label="Processing Visuals" />
                  <WorkflowStep currentStep={currentStep} stepName="generating" label="Generating Documentation" />
                </>
              )}
            </div>
          )}
        </div>

        {/* Results Section */}
        {result && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700">

            {/* Specific Answer Card */}
            {result.specific_answer && (
              <div className="bg-indigo-900/20 border border-indigo-500/30 rounded-2xl p-6 backdrop-blur-sm shadow-xl shadow-indigo-900/10">
                <h3 className="text-sm font-semibold text-indigo-300 uppercase tracking-wider mb-2 flex items-center gap-2">
                  <CheckCircle2 size={16} />
                  Answer to your specific question
                </h3>
                <p className="text-indigo-100 leading-relaxed text-lg font-medium">{result.specific_answer}</p>
              </div>
            )}

            <div className="flex flex-col md:flex-row gap-6">
              {/* Summary Card */}
              <div className="flex-1 bg-neutral-900/50 border border-neutral-800 rounded-2xl p-6 backdrop-blur-sm">
                <h3 className="text-sm font-semibold text-indigo-400 uppercase tracking-wider mb-3">Summary</h3>
                <p className="text-neutral-300 leading-relaxed">{result.summary}</p>
              </div>

              {/* Actions */}
              <div className="flex md:flex-col gap-3">
                <button
                  onClick={copyToClipboard}
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-neutral-300 rounded-xl transition-colors"
                >
                  <Copy size={18} />
                  <span>Copy Markdown</span>
                </button>
                <button
                  onClick={downloadJson}
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-neutral-900 border border-neutral-800 hover:bg-neutral-800 text-neutral-300 rounded-xl transition-colors"
                >
                  <FileJson size={18} />
                  <span>Export JSON</span>
                </button>
              </div>
            </div>

            {/* Markdown Content */}
            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl overflow-hidden shadow-2xl">
              <div className="border-b border-neutral-800 bg-neutral-900/50 p-4 px-8 flex items-center gap-3">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-500/20 border border-red-500/50" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500/20 border border-yellow-500/50" />
                  <div className="w-3 h-3 rounded-full bg-green-500/20 border border-green-500/50" />
                </div>
                <span className="text-sm text-neutral-500 font-mono ml-4">{result.title}</span>
              </div>
              <div className="p-8 md:p-12 prose prose-invert prose-indigo max-w-none">
                <div className="prose-headings:font-bold prose-h1:text-3xl prose-h2:text-2xl prose-p:text-neutral-300 prose-pre:bg-black/50 prose-pre:border prose-pre:border-neutral-800">
                  <ReactMarkdown>{result.content_markdown}</ReactMarkdown>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
