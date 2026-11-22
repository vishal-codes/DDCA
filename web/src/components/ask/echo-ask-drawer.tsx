"use client";

import { useEffect, useRef, useState } from "react";
import { useAppShell } from "@/components/shell/app-shell";
import { Dialog } from "@/components/shared/dialog";
import { answerEchoQuestion, applyEchoAskAction, ECHO_ASK_PROMPTS, type EchoAskAnswer } from "@/lib/data/echo-ask";
import { formatSampleDate } from "@/lib/format-date";

type Message = EchoAskAnswer & { question: string };

export function EchoAskDrawer({ onClose }: { onClose: () => void }) {
  const { echoExplorer } = useAppShell();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages.length]);
  function ask(question: string) {
    if (!echoExplorer || echoExplorer.pending || !question.trim()) return;
    const answer = answerEchoQuestion(question, echoExplorer);
    applyEchoAskAction(answer.action, echoExplorer);
    setMessages((previous) => [...previous, { ...answer, question: question.trim() }]);
    setInput("");
  }
  const disabled = !echoExplorer || echoExplorer.pending;
  return <Dialog title="Ask about this map" kind="ask" onClose={onClose}>
    <p className="caption">Uses the same checked records and filters as ECHO. Supports history, event selection, layers and official alerts. No web browsing or AI key required.</p>
    {disabled && <p role="status">Waiting for source checks for this location to finish.</p>}
    <div className="ask-prompts">{ECHO_ASK_PROMPTS.map((question) => <button type="button" key={question} disabled={disabled} onClick={() => ask(question)}>{question}</button>)}</div>
    <div ref={log} className="ask-conversation" role="log" aria-label="Answers from this map" aria-live="polite">
      {!messages.length && <p className="caption">Try a prompt, or enter: Show earthquake history since 2010 magnitude 5 within 200 km.</p>}
      {messages.map((message, index) => <div className="ask-message-pair" key={index}>
        <p className="surface-card ask-question">{message.question}</p>
        <article className="surface-card ask-answer">
          <p className="echo-alert-text">{message.text}</p>
          <div className="chip-group">{message.citations.map((citation, citationIndex) => <div key={citationIndex}>
            {citation.url ? <a className="chip source-link" href={citation.url} target="_blank" rel="noopener noreferrer">{citation.name}</a> : <span className="chip">{citation.name}</span>}
            {citation.time && <p className="caption"><time dateTime={citation.time}>{formatSampleDate(citation.time)}</time></p>}
          </div>)}</div>
          {message.action && <button type="button" className="text-link" onClick={onClose}>View map</button>}
        </article>
      </div>)}
    </div>
    <div className="ask-compose">
      <p className="surface-card ask-boundary">Follow official orders. Historical activity does not predict an earthquake or establish that a place is safe.</p>
      <form onSubmit={(event) => { event.preventDefault(); ask(input); }}>
        <label className="sr-only" htmlFor="echo-ask-input">Ask about this map</label>
        <input id="echo-ask-input" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask about this map" maxLength={500} required disabled={disabled} />
        <button type="submit" className="primary-button" disabled={disabled}>Send</button>
      </form>
    </div>
  </Dialog>;
}
