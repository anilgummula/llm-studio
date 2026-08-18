import { useEffect, useRef, useState } from "react";
import { ChevronDown, ArrowUp, Loader2 } from "lucide-react";
import { EmptyState, PageHeader } from "../components/ui";
import * as api from "../services/api";
import type { ChatMessage, Model } from "../types";

export default function RunModel() {
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(true);
  const [modelId, setModelId] = useState("");
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>({});
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    api
      .listModels()
      .then((ms) => {
        setModels(ms);
        const ready = ms.filter((m) => m.status === "ready");
        if (ready.length) setModelId(ready[0].id);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, modelId, streaming]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const ready = models.filter((m) => m.status === "ready");
  const model = ready.find((m) => m.id === modelId);
  const latestVersion = model?.versions.filter((v) => v.status === "ready").slice(-1)[0];
  const thread = messages[modelId] || [];

  const send = () => {
    const text = input.trim();
    if (!text || streaming || !model) return;
    setInput("");
    const next: ChatMessage[] = [...thread, { role: "user", text }];
    setMessages((m) => ({ ...m, [modelId]: next }));
    setStreaming(true);

    let assembled = "";
    const controller = new AbortController();
    abortRef.current = controller;

    api.streamChat(
      modelId,
      text,
      latestVersion?.id ?? null,
      {
        onToken: (t) => {
          assembled += t;
          setMessages((m) => ({
            ...m,
            [modelId]: [...next, { role: "assistant", text: assembled }],
          }));
        },
        onDone: () => setStreaming(false),
        onError: (msg) => {
          setMessages((m) => ({
            ...m,
            [modelId]: [...next, { role: "assistant", text: `⚠️ ${msg}` }],
          }));
          setStreaming(false);
        },
      },
      controller.signal
    );
  };

  if (loading) return <div className="py-10 text-center text-sm text-muted">Loading...</div>;

  if (ready.length === 0) {
    return (
      <div>
        <PageHeader title="Run Model" />
        <EmptyState text="No trained models available." sub="Train a model before running it." />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-120px)] max-h-[760px] flex-col">
      <div className="relative mb-5">
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between rounded-[10px] border border-subtle bg-card-2 px-3.5 py-3 text-[15px] text-text"
        >
          <span>
            🧠 &nbsp;{model?.name} <span className="text-muted">&middot; {latestVersion?.version}</span>
          </span>
          <ChevronDown size={16} className="text-muted" />
        </button>
        {open && (
          <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-10 rounded-[10px] border border-subtle bg-card p-1.5 shadow-2xl">
            <div className="px-2.5 py-2 text-xs text-muted">Select model</div>
            {ready.map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  setModelId(m.id);
                  setOpen(false);
                }}
                className={`mb-0.5 w-full rounded-lg p-2.5 text-left ${m.id === modelId ? "bg-accent-dim" : ""}`}
              >
                <div className="flex items-center gap-2">
                  <span className={`h-1.5 w-1.5 rounded-full ${m.id === modelId ? "bg-accent" : "bg-muted"}`} />
                  <span className="text-sm text-text">{m.name}</span>
                </div>
                <div className="ml-3.5 text-xs text-muted">
                  {m.base_model} &middot; {m.versions.filter((v) => v.status === "ready").slice(-1)[0]?.version}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto pr-1">
        {thread.length === 0 ? (
          <div className="pt-[12%] text-center">
            <div className="mb-2 text-xl font-semibold text-text">{model?.name}</div>
            <div className="mb-1.5 text-[15px] text-text">What can I help you with?</div>
            <div className="text-sm text-muted">Ask a question about your trained model.</div>
          </div>
        ) : (
          <div className="flex flex-col gap-5.5 pb-5">
            {thread.map((m, i) => (
              <div key={i}>
                <div className="mb-1.5 text-xs font-medium text-muted">{m.role === "user" ? "You" : model?.name}</div>
                <div className="max-w-[640px] text-[15px] leading-relaxed text-text">{m.text}</div>
              </div>
            ))}
            {streaming && thread[thread.length - 1]?.role === "user" && (
              <div>
                <div className="mb-1.5 text-xs font-medium text-muted">{model?.name}</div>
                <Loader2 size={16} className="animate-spin-slow text-muted" />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-2 border-t border-subtle pt-4">
        <div className="flex items-end gap-2.5 rounded-[14px] border border-subtle bg-card-2 py-2.5 pl-4 pr-2.5">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Ask your model anything..."
            rows={1}
            className="max-h-[120px] flex-1 resize-none bg-transparent text-[15px] leading-relaxed text-text outline-none placeholder:text-muted"
          />
          <button
            onClick={send}
            disabled={!input.trim() || streaming}
            className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] border ${
              input.trim() ? "border-accent bg-accent" : "border-subtle bg-card"
            } ${input.trim() ? "cursor-pointer" : "cursor-not-allowed"}`}
          >
            <ArrowUp size={16} className={input.trim() ? "text-white" : "text-muted"} />
          </button>
        </div>
      </div>
    </div>
  );
}
