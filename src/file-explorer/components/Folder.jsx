import { useState } from "react";
import { File } from "./File";

const sortChildren = (children) =>
  [...children].sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "folder" ? -1 : 1));

const NewItemInput = ({ type, depth, siblings, onCommit, onCancel }) => {
  const [name, setName] = useState("");
  const trimmed = name.trim();
  const duplicate = siblings.some((c) => c.name.toLowerCase() === trimmed.toLowerCase());

  const submit = () => {
    if (!trimmed) return onCancel();
    if (!duplicate) onCommit(trimmed);
  };

  return (
    <div className="fe-new" style={{ paddingLeft: 12 + depth * 20 + 18 }}>
      <span className="fe-new-icon">{type === "folder" ? "▣" : "▢"}</span>
      <input
        autoFocus
        className={`fe-new-input ${duplicate ? "fe-new-bad" : ""}`}
        value={name}
        placeholder={type === "folder" ? "folder name" : "file name.ext"}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
          if (e.key === "Escape") onCancel();
        }}
        onBlur={onCancel}
        aria-invalid={duplicate}
      />
      {duplicate && <span className="fe-new-msg">already exists</span>}
    </div>
  );
};

export const Folder = ({ data, depth = 0, expanded, selectedId, creating, onToggle, onSelect, onCreate, onCancelCreate }) => {
  const open = expanded.has(data.id);
  const isSelected = selectedId === data.id;
  const childProps = { depth: depth + 1, expanded, selectedId, creating, onToggle, onSelect, onCreate, onCancelCreate };

  return (
    <div role="group">
      <button
        type="button"
        role="treeitem"
        aria-expanded={open}
        aria-selected={isSelected}
        className={`fe-row ${isSelected ? "fe-row-on" : ""}`}
        style={{ paddingLeft: 12 + depth * 20 }}
        onClick={() => {
          onSelect(data.id);
          onToggle(data.id);
        }}
      >
        <span className={`fe-caret ${open ? "fe-caret-open" : ""}`}>▸</span>
        <svg className="fe-folder" viewBox="0 0 20 16" width="18" height="15" aria-hidden="true">
          <path d="M1 3a1 1 0 011-1h5l2 2h9a1 1 0 011 1v9a1 1 0 01-1 1H2a1 1 0 01-1-1z" fill={open ? "#ffb000" : "#c98f00"} />
        </svg>
        <span className="fe-name">{data.name}</span>
        <span className="fe-badge">{data.children.length}</span>
      </button>

      {open && (
        <div>
          {creating?.parentId === data.id && (
            <NewItemInput
              type={creating.type}
              depth={depth + 1}
              siblings={data.children}
              onCommit={(name) => onCreate(data.id, creating.type, name)}
              onCancel={onCancelCreate}
            />
          )}
          {sortChildren(data.children).map((child) =>
            child.type === "file" ? (
              <File key={child.id} data={child} depth={depth + 1} selected={selectedId === child.id} onSelect={() => onSelect(child.id)} />
            ) : (
              <Folder key={child.id} data={child} {...childProps} />
            ),
          )}
          {data.children.length === 0 && creating?.parentId !== data.id && (
            <p className="fe-empty" style={{ paddingLeft: 12 + (depth + 1) * 20 + 18 }}>empty</p>
          )}
        </div>
      )}
    </div>
  );
};
