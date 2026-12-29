const EXT_COLORS = {
  pdf: "#ff5a36", docx: "#5ab0ff", txt: "#c9cfdb", jpg: "#46d160", png: "#46d160",
  jsx: "#ffb000", json: "#ffb000", mp4: "#b08cff",
};

export const File = ({ data, depth, selected, onSelect }) => {
  const ext = data.extension || data.name.split(".").pop();
  return (
    <button
      type="button"
      role="treeitem"
      aria-selected={selected}
      className={`fe-row ${selected ? "fe-row-on" : ""}`}
      style={{ paddingLeft: 12 + depth * 20 + 18 }}
      onClick={onSelect}
    >
      <span className="fe-ext" style={{ background: EXT_COLORS[ext] || "#8b93a5" }}>{ext.slice(0, 4)}</span>
      <span className="fe-name">{data.name}</span>
    </button>
  );
};
