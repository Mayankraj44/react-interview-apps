import { useState } from "react";
import { Folder } from "./components/Folder";
import { addChild, countFiles, findNode, folderIds, parentOf, pathTo, removeNode } from "./tree";
import "./index.css";

// Decide what would be the structure of the object containing folder object
// Additional Feature you can generate a new config also by adding new folder and files on the current config

const CONFIG = {
    id: "root",
    name: "My Files",
    type: "folder",
    children: [
        {
            id: "folder-1",
            name: "Documents",
            type: "folder",
            children: [
                {
                    id: "folder-1-1",
                    name: "Work",
                    type: "folder",
                    children: [
                        {
                            id: "file-1",
                            name: "Resume.pdf",
                            type: "file",
                            extension: "pdf",
                        },
                        {
                            id: "file-2",
                            name: "Project Proposal.docx",
                            type: "file",
                            extension: "docx",
                        },
                    ],
                },
                {
                    id: "file-3",
                    name: "Notes.txt",
                    type: "file",
                    extension: "txt",
                },
            ],
        },
        {
            id: "folder-2",
            name: "Pictures",
            type: "folder",
            children: [
                {
                    id: "file-4",
                    name: "Vacation.jpg",
                    type: "file",
                    extension: "jpg",
                },
                {
                    id: "file-5",
                    name: "Profile.png",
                    type: "file",
                    extension: "png",
                },
                {
                    id: "folder-2-1",
                    name: "Screenshots",
                    type: "folder",
                    children: [
                        {
                            id: "file-6",
                            name: "Screenshot-01.png",
                            type: "file",
                            extension: "png",
                        },
                    ],
                },
            ],
        },
        {
            id: "folder-3",
            name: "Projects",
            type: "folder",
            children: [
                {
                    id: "folder-3-1",
                    name: "React App",
                    type: "folder",
                    children: [
                        {
                            id: "file-7",
                            name: "App.jsx",
                            type: "file",
                            extension: "jsx",
                        },
                        {
                            id: "file-8",
                            name: "package.json",
                            type: "file",
                            extension: "json",
                        },
                    ],
                },
            ],
        },
        {
            id: "file-9",
            name: "Introduction.mp4",
            type: "file",
            extension: "mp4",
        },
    ],
};

let nextId = 100;

const FileExplorer = () => {
  const [tree, setTree] = useState(CONFIG);
  const [expanded, setExpanded] = useState(() => new Set(["root", "folder-1"]));
  const [selectedId, setSelectedId] = useState(null);
  const [creating, setCreating] = useState(null); // { parentId, type }

  const selected = selectedId ? findNode(tree, selectedId) : null;

  const toggle = (id) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  // New items go into the selected folder, or next to the selected file, or the root
  const startCreate = (type) => {
    const parent = !selected ? tree : selected.type === "folder" ? selected : parentOf(tree, selected.id) || tree;
    setExpanded((prev) => new Set(prev).add(parent.id));
    setCreating({ parentId: parent.id, type });
  };

  const create = (parentId, type, name) => {
    const id = `new-${nextId++}`;
    const node =
      type === "folder"
        ? { id, name, type, children: [] }
        : { id, name, type, extension: name.includes(".") ? name.split(".").pop().toLowerCase() : "" };
    setTree((prev) => addChild(prev, parentId, node));
    setCreating(null);
    setSelectedId(id);
  };

  const remove = () => {
    if (!selected || selected.id === tree.id) return;
    const parent = parentOf(tree, selected.id);
    setTree((prev) => removeNode(prev, selected.id));
    setSelectedId(parent?.id ?? null);
  };

  const crumbs = selected ? pathTo(tree, selected.id) : null;

  return (
    <div className="fe-page">
      <h2 className="fe-title">File Explorer</h2>

      <div className="fe-toolbar">
        <button type="button" className="fe-btn" onClick={() => startCreate("file")}>+ File</button>
        <button type="button" className="fe-btn" onClick={() => startCreate("folder")}>+ Folder</button>
        <button type="button" className="fe-btn fe-danger" disabled={!selected || selected.id === tree.id} onClick={remove}>Delete</button>
        <span className="fe-sep" />
        <button type="button" className="fe-btn" onClick={() => setExpanded(new Set(folderIds(tree)))}>Expand all</button>
        <button type="button" className="fe-btn" onClick={() => setExpanded(new Set())}>Collapse all</button>
      </div>

      <div className="fe-window">
        <div className="fe-tree" role="tree" aria-label="Files">
          <Folder
            data={tree}
            expanded={expanded}
            selectedId={selectedId}
            creating={creating}
            onToggle={toggle}
            onSelect={setSelectedId}
            onCreate={create}
            onCancelCreate={() => setCreating(null)}
          />
        </div>
        <div className="fe-status">
          {crumbs ? (
            <>
              <span className="fe-path">{crumbs.join(" / ")}</span>
              <span>{selected.type === "folder" ? `${countFiles(selected)} files` : (selected.extension || "file").toUpperCase()}</span>
            </>
          ) : (
            <span>Select a file or folder. New items are added to the selected folder.</span>
          )}
        </div>
      </div>
    </div>
  );
};

export default FileExplorer;
