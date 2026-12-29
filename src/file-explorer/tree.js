// Pure helpers for the immutable file tree

export const findNode = (node, id) => {
  if (node.id === id) return node;
  for (const child of node.children || []) {
    const hit = findNode(child, id);
    if (hit) return hit;
  }
  return null;
};

export const pathTo = (node, id, trail = []) => {
  const here = [...trail, node.name];
  if (node.id === id) return here;
  for (const child of node.children || []) {
    const hit = pathTo(child, id, here);
    if (hit) return hit;
  }
  return null;
};

export const addChild = (node, parentId, child) =>
  node.id === parentId
    ? { ...node, children: [...node.children, child] }
    : node.children ? { ...node, children: node.children.map((c) => addChild(c, parentId, child)) } : node;

export const removeNode = (node, id) =>
  node.children ? { ...node, children: node.children.filter((c) => c.id !== id).map((c) => removeNode(c, id)) } : node;

export const folderIds = (node) =>
  node.type === "folder" ? [node.id, ...node.children.flatMap(folderIds)] : [];

export const countFiles = (node) =>
  node.type === "file" ? 1 : node.children.reduce((sum, c) => sum + countFiles(c), 0);

export const parentOf = (node, id) => {
  for (const child of node.children || []) {
    if (child.id === id) return node;
    const hit = parentOf(child, id);
    if (hit) return hit;
  }
  return null;
};
