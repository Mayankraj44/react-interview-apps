import { useState } from "react";

const COLORS = ["#ff4500", "#0079d3", "#46d160", "#ff66ac", "#7193ff", "#ffb000", "#00a6a5"];
const colorFor = (name) => COLORS[[...name].reduce((s, ch) => s + ch.charCodeAt(0), 0) % COLORS.length];
const initials = (name) => name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
const countAll = (node) => node.replies.reduce((sum, r) => sum + 1 + countAll(r), 0);

export default function Comment({ data, onReply, onVote }) {
  const [collapsed, setCollapsed] = useState(false);
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState("");
  const [myVote, setMyVote] = useState(0); // -1, 0, 1: one vote per user, a second click undoes it

  const castVote = (dir) => {
    const next = myVote === dir ? 0 : dir;
    onVote(data.id, next - myVote);
    setMyVote(next);
  };

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onReply(data.id, text.trim());
    setText("");
    setReplying(false);
    setCollapsed(false);
  };

  const hidden = countAll(data);
  const scoreClass = myVote === 1 ? "nc-score-up" : myVote === -1 ? "nc-score-down" : "";

  return (
    <div className="nc-comment">
      <div className="nc-gutter">
        <span className="nc-avatar" style={{ background: colorFor(data.author) }}>{initials(data.author)}</span>
        {!collapsed && (
          <button
            type="button"
            className="nc-line"
            aria-label="Collapse thread"
            aria-expanded="true"
            onClick={() => setCollapsed(true)}
          />
        )}
      </div>

      <div className="nc-main">
        <div className="nc-meta">
          <span className="nc-author">{data.author}</span>
          <span className="nc-dot">•</span>
          <span className="nc-time">{data.time}</span>
          {collapsed && (
            <button type="button" className="nc-expand" onClick={() => setCollapsed(false)}>
              + {hidden > 0 ? `${hidden} more ${hidden === 1 ? "reply" : "replies"}` : "expand"}
            </button>
          )}
        </div>

        {!collapsed && (
          <>
            <p className="nc-text">{data.comment}</p>
            <div className="nc-actions">
              <div className="nc-votes">
                <button type="button" aria-label="Upvote" aria-pressed={myVote === 1} className={`nc-vote ${myVote === 1 ? "nc-up" : ""}`} onClick={() => castVote(1)}>
                  <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor"><path d="M10 2 2 11h4.5v7h7v-7H18z" /></svg>
                </button>
                <span className={`nc-score ${scoreClass}`}>{data.votes}</span>
                <button type="button" aria-label="Downvote" aria-pressed={myVote === -1} className={`nc-vote ${myVote === -1 ? "nc-down" : ""}`} onClick={() => castVote(-1)}>
                  <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor"><path d="M10 18 2 9h4.5V2h7v7H18z" /></svg>
                </button>
              </div>
              <button type="button" className="nc-action" onClick={() => setReplying((r) => !r)}>
                <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 4h14v9H8l-4 3.5V13H3z" strokeLinejoin="round" /></svg>
                {replying ? "Cancel" : "Reply"}
              </button>
            </div>

            {replying && (
              <form className="nc-reply-form" onSubmit={submit}>
                <textarea
                  className="nc-input"
                  placeholder={`Reply to ${data.author}…`}
                  value={text}
                  rows={3}
                  onChange={(e) => setText(e.target.value)}
                  autoFocus
                />
                <div className="nc-compose-bar">
                  <button type="button" className="nc-btn" onClick={() => setReplying(false)}>Cancel</button>
                  <button type="submit" className="nc-btn nc-btn-primary" disabled={!text.trim()}>Reply</button>
                </div>
              </form>
            )}

            {data.replies.length > 0 && (
              <div className="nc-replies">
                {data.replies.map((reply) => (
                  <Comment key={reply.id} data={reply} onReply={onReply} onVote={onVote} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
