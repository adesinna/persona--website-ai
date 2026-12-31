"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { stripBold } from "@/lib/rich-text";

type Msg = { role: "user" | "assistant"; content: string };

const AGENT = "Rick Sanchez";
const GREETING: Msg = {
  role: "assistant",
  content:
    "Hey, I'm **Rick Sanchez**, Emmanuel's AI assistant. Ask me anything about his career: his work at Google, his Kubernetes and cloud experience, certifications, or what he could bring to your team.",
};
const SUGGESTIONS = [
  "What does Emmanuel do at Google?",
  "Summarize his career journey",
  "What's his Kubernetes experience?",
  "Which certifications does he hold?",
];

/* ── Tiny, safe markdown renderer: **bold**, links, bullet lists, paragraphs ── */
function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|https?:\/\/[^\s)]+|[\w.+-]+@[\w-]+\.[\w.-]+)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const key = `${keyBase}-${i++}`;
    if (tok.startsWith("**")) out.push(<strong key={key}>{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith("http"))
      out.push(<a key={key} href={tok} target="_blank" rel="noopener noreferrer">{tok.replace(/^https?:\/\/(www\.)?/, "")}</a>);
    else out.push(<a key={key} href={`mailto:${tok.replace(/\.$/, "")}`}>{tok}</a>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = (k: number) => {
    if (list.length) {
      blocks.push(<ul key={`ul-${k}`}>{list.map((li, j) => <li key={j}>{inline(li, `li-${k}-${j}`)}</li>)}</ul>);
      list = [];
    }
  };
  text.split("\n").forEach((raw, k) => {
    const line = raw.trim();
    const bullet = line.match(/^[-*•]\s+(.*)/) || line.match(/^\d+[.)]\s+(.*)/);
    if (bullet) return void list.push(bullet[1]);
    flush(k);
    if (line) blocks.push(<p key={`p-${k}`}>{inline(line.replace(/^#+\s*/, ""), `p-${k}`)}</p>);
  });
  flush(-1);
  return <>{blocks}</>;
}

/** Rick's avatar: an original atom mark in the site's colours, drawn inline (no image download). */
function RickAvatar({ size = 34 }: { size?: number }) {
  const gradient = `rick-${useId()}`;
  return (
    <span className="rick-avatar" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 40 40" width={size} height={size}>
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#17233b" />
            <stop offset="1" stopColor="#17845a" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" fill={`url(#${gradient})`} />
        <g fill="none" stroke="#fff" strokeWidth="1.7" opacity=".95">
          <ellipse cx="20" cy="20" rx="13" ry="5.2" />
          <ellipse cx="20" cy="20" rx="13" ry="5.2" transform="rotate(60 20 20)" />
          <ellipse cx="20" cy="20" rx="13" ry="5.2" transform="rotate(-60 20 20)" />
        </g>
        <circle cx="20" cy="20" r="3.2" fill="#fff" />
      </svg>
    </span>
  );
}

const FOCUSABLE = 'button:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessagesState] = useState<Msg[]>([GREETING]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  /** Read out by screen readers once a reply is complete, instead of token by token. */
  const [announcement, setAnnouncement] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const wasOpen = useRef(false);

  // The latest conversation, readable right away. State alone lags a render behind, so a message sent
  // straight after "New chat" could otherwise be built on the conversation that was just cleared.
  const messagesRef = useRef<Msg[]>([GREETING]);
  const setMessages = (next: Msg[]) => {
    messagesRef.current = next;
    setMessagesState(next);
  };

  // Scroll to the newest message whenever the conversation or the typing indicator changes.
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- these are the triggers, not values read inside
  }, [messages, loading]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (open) timer = setTimeout(() => inputRef.current?.focus(), 250);
    else if (wasOpen.current) launcherRef.current?.focus(); // give focus back to what opened the chat
    wasOpen.current = open;
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Open from any link to #ask-rick (and on page load with that hash).
  useEffect(() => {
    const check = () => {
      if (window.location.hash === "#ask-rick") {
        setOpen(true);
        history.replaceState(null, "", window.location.pathname + window.location.search);
      }
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, []);

  async function send(text: string) {
    const content = text.trim();
    if (!content || abortRef.current) return; // a reply is still on its way

    const history: Msg[] = [...messagesRef.current, { role: "user", content }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setLoading(true);
    setAnnouncement("");

    const controller = new AbortController();
    abortRef.current = controller;
    // Once "New chat" cancels this request, nothing it does may touch the new conversation.
    const isCurrent = () => abortRef.current === controller;
    let finalReply = "";

    const setReply = (reply: string) => {
      if (!isCurrent()) return;
      finalReply = reply;
      const next = messagesRef.current.slice();
      next[next.length - 1] = { role: "assistant", content: reply };
      setMessages(next);
    };

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Greeting is UI-only; don't send it to the model.
        body: JSON.stringify({ messages: history.slice(1) }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        setReply(data.error || "Something went wrong. Please try again.");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let reply = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        reply += decoder.decode(value, { stream: true });
        setReply(reply);
      }
      if (!reply.trim()) setReply("Hmm, I came up empty on that one. Could you try rephrasing?");
    } catch (err) {
      if ((err as Error).name !== "AbortError") setReply("Connection lost. Please try again.");
    } finally {
      // Only the latest request may clear state; an older, cancelled one must not touch a newer chat.
      if (isCurrent()) {
        abortRef.current = null;
        setLoading(false);
        setAnnouncement(`Rick: ${stripBold(finalReply)}`);
      }
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(input);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  };
  const reset = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([GREETING]);
    setInput("");
    setLoading(false);
    setAnnouncement("");
    inputRef.current?.focus();
  };

  // Keep Tab and Shift+Tab inside the open dialog.
  const onDialogKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const items = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const last = messages[messages.length - 1];
  const thinking = loading && last.role === "assistant" && !last.content;
  const hasConversation = messages.length > 1;

  return (
    <>
      <button
        ref={launcherRef}
        className={`chat-launcher${open ? " is-hidden" : ""}`}
        onClick={() => setOpen(true)}
        inert={open}
        aria-label={`Chat with ${AGENT}`}
        aria-expanded={open}
        aria-controls="rick-chat"
      >
        <RickAvatar size={30} />
        <span className="chat-launcher__text">
          <strong>Ask Rick</strong>
          <small>AI career assistant</small>
        </span>
      </button>

      {/* A native <dialog> would need showModal() and new open/close styling; this ARIA dialog behaves the same.
          The key handler is its focus trap. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <section
        ref={dialogRef}
        id="rick-chat"
        className={`chat${open ? " is-open" : ""}`}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="dialog"
        aria-modal="true"
        aria-label={`Chat with ${AGENT}`}
        aria-hidden={!open}
        inert={!open}
        onKeyDown={onDialogKeyDown}
      >
        <header className="chat__head">
          <RickAvatar />
          <div className="chat__title">
            <strong>{AGENT}</strong>
            <small><span className="pulse" /> Emmanuel&apos;s AI assistant</small>
          </div>
          <button className="chat__new" onClick={reset} disabled={!hasConversation} title="Start a new chat">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            New chat
          </button>
          <button className="chat__icon-btn" onClick={() => setOpen(false)} aria-label="Close chat" title="Close">
            <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>

        <output className="sr-only" aria-live="polite">
          {announcement}
        </output>

        <div className="chat__body" ref={listRef}>
          {messages.map((m, i) =>
            m.role === "assistant" && !m.content ? null : (
              <div key={i} className={`msg msg--${m.role}`}>
                {m.role === "assistant" && <RickAvatar size={26} />}
                <div className="msg__bubble">
                  {m.role === "assistant" ? <Markdown text={m.content} /> : <p>{m.content}</p>}
                </div>
              </div>
            )
          )}

          {thinking && (
            <div className="msg msg--assistant">
              <RickAvatar size={26} />
              <div className="msg__bubble msg__bubble--typing" aria-label="Rick is typing">
                <span /><span /><span />
              </div>
            </div>
          )}

          {hasConversation && !loading && (
            <div className="chat__restart">
              <button onClick={reset}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
                Start a new chat
              </button>
            </div>
          )}

          {messages.length === 1 && (
            <div className="chat__suggestions">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)}>{s}</button>
              ))}
            </div>
          )}
        </div>

        <form className="chat__form" onSubmit={onSubmit}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Ask about Emmanuel's career…"
            rows={1}
            maxLength={1000}
            aria-label="Your message"
          />
          <button type="submit" className="chat__send" disabled={loading || !input.trim()} aria-label="Send">
            <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        </form>
        <p className="chat__note">AI answers may be imperfect. Confirm details with Emmanuel.</p>
      </section>
    </>
  );
}
