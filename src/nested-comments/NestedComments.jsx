import { useState } from "react";
import Comment from "./components/Comment";
import "./index.css";

const seed = [
  { id: 1, time: "4h", author: "Asha Rao", comment: "Closures finally clicked for me after building the counter example.", votes: 4, replies: [] },
  {
    id: 2,
    time: "6h",
    author: "Dev Patel",
    comment: "Is it better to keep comment state in one tree or normalise it by id?",
    votes: 7,
    replies: [
      {
        id: 3,
    time: "5h",
        author: "Mina Cho",
        comment: "A tree is fine for a demo. Normalise once you need to update deep nodes often.",
        votes: 3,
        replies: [
          { id: 4, time: "3h", author: "Dev Patel", comment: "Makes sense, I'll try the tree first.", votes: 1, replies: [] },
          { id: 5, time: "3h", author: "Leo Park", comment: "Recursion keeps the render code tiny too.", votes: 2, replies: [] },
        ],
      },
      { id: 6, time: "2h", author: "Sam Ortiz", comment: "Either way, give every node a stable id.", votes: 5, replies: [] },
    ],
  },
  {
    id: 7,
    time: "1h",
    author: "Ivy Chen",
    comment: "Collapsing long threads is the feature I miss most.",
    votes: 2,
    replies: [{ id: 8, time: "45m", author: "Asha Rao", comment: "Try the − button on any comment.", votes: 0, replies: [] }],
  },
];

const ME = "You";
let nextId = 100;

const mapTree = (nodes, id, fn) =>
  nodes.map((n) => (n.id === id ? fn(n) : { ...n, replies: mapTree(n.replies, id, fn) }));

const countAll = (nodes) => nodes.reduce((sum, n) => sum + 1 + countAll(n.replies), 0);

export default function NestedComments() {
  const [comments, setComments] = useState(seed);
  const [draft, setDraft] = useState("");

  const makeNode = (text) => ({ id: nextId++, time: "just now", author: ME, comment: text, votes: 0, replies: [] });

  const addTop = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setComments((prev) => [makeNode(draft.trim()), ...prev]);
    setDraft("");
  };
  const addReply = (parentId, text) =>
    setComments((prev) => mapTree(prev, parentId, (n) => ({ ...n, replies: [...n.replies, makeNode(text)] })));
  const vote = (id, delta) => setComments((prev) => mapTree(prev, id, (n) => ({ ...n, votes: n.votes + delta })));

  return (
    <div className="nc-page">
      <div className="nc-head">
        <h2 className="nc-title">Comments</h2>
        <span className="nc-count">{countAll(comments)} total</span>
      </div>

      <form className="nc-compose" onSubmit={addTop}>
        <p className="nc-compose-as">Comment as <b>{ME}</b></p>
        <textarea
          className="nc-input"
          placeholder="What are your thoughts?"
          value={draft}
          rows={3}
          onChange={(e) => setDraft(e.target.value)}
        />
        <div className="nc-compose-bar">
          <button type="submit" className="nc-btn nc-btn-primary" disabled={!draft.trim()}>Comment</button>
        </div>
      </form>

      <div className="nc-thread">
        {comments.map((c) => (
          <Comment key={c.id} data={c} onReply={addReply} onVote={vote} />
        ))}
      </div>
    </div>
  );
}
