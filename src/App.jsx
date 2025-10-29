import { useState, useRef } from "react";
import { ReactFlow, Background, Controls } from "@xyflow/react";
import { toJpeg } from "html-to-image";
import "@xyflow/react/dist/style.css";
import "./index.css";

const SAMPLE_JSON = `{
  "user": {
    "id": 1,
    "name": "John Doe",
    "address": {
      "city": "New York",
      "country": "USA"
    },
    "items": [
      { "name": "item1" },
      { "name": "item2" }
    ]
  }
}`;

let idCounter = 0;
const nextId = () => `node_${idCounter++}`;

function getCssVar(name) {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
}

function getStyle(type) {
  const base = {
    padding: 10,
    borderRadius: 8,
    border: `1px solid ${getCssVar("--border")}`,
    color: getCssVar("--text"),
    background: getCssVar("--panel"),
    boxShadow: "0 0 6px rgba(0, 0, 0, 0.15)",
  };

  if (type === "object")
    return { ...base, background: getCssVar("--btn-primary"), color: "#fff" };

  if (type === "array")
    return { ...base, background: getCssVar("--btn-accent"), color: "#fff" };

  return base;
}

function buildTree(json, theme) {
  idCounter = 0;
  const nodes = [];
  const edges = [];
  const levels = [];

  function ensureLevel(l) {
    while (levels.length <= l) levels.push(0);
  }

  function walk(value, key, parentId, depth, path) {
    ensureLevel(depth);
    const x = depth * 260;
    const y = levels[depth] * 110;
    levels[depth]++;

    const type =
      value !== null && typeof value === "object"
        ? Array.isArray(value)
          ? "array"
          : "object"
        : "primitive";

    const nodeId = nextId();
    const label = type === "primitive" ? `${key}: ${String(value)}` : key;

    nodes.push({
      id: nodeId,
      position: { x, y },
      data: { label, type, path },
      style: getStyle(type, theme),
    });

    if (parentId)
      edges.push({
        id: `${parentId}-${nodeId}`,
        source: parentId,
        target: nodeId,
      });

    if (type === "object")
      for (const k in value)
        walk(value[k], k, nodeId, depth + 1, `${path}.${k}`);
    else if (type === "array")
      value.forEach((v, i) =>
        walk(v, `[${i}]`, nodeId, depth + 1, `${path}[${i}]`)
      );
  }

  walk(json, "$", null, 0, "$");
  return { nodes, edges };
}

export default function App() {
  const [jsonText, setJsonText] = useState(SAMPLE_JSON);
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState("");
  const [theme, setTheme] = useState("light");

  const flowRef = useRef(null);

  const generate = () => {
    try {
      const parsed = JSON.parse(jsonText);
      const { nodes, edges } = buildTree(parsed, theme);
      setNodes(nodes);
      setEdges(edges);
      setMsg("");
    } catch {
      setMsg("Invalid JSON");
    }
  };

  const searchNode = () => {
    setMsg("");
    let cleaned = search.trim();
    if (cleaned.startsWith("$.")) cleaned = cleaned.slice(2);
    const full = "$." + cleaned;

    const match = nodes.find((n) => n.data.path === full);
    if (!match) return setMsg("No match found");

    setNodes((prev) =>
      prev.map((n) =>
        n.id === match.id
          ? { ...n, style: { ...n.style, border: "3px solid #e84393" } }
          : { ...n, style: getStyle(n.data.type, theme) }
      )
    );

    setMsg("Match found: " + match.data.path);
  };

  const handleNodeClick = (_, node) => {
    navigator.clipboard.writeText(node.data.path);
    setMsg("Copied: " + node.data.path);
  };

  const reset = () => {
    setJsonText(SAMPLE_JSON);
    setNodes([]);
    setEdges([]);
    setSearch("");
    setMsg("");
  };

  const downloadJPEG = () => {
    const viewport = document.querySelector(".react-flow__viewport");
    if (!viewport) return;
    toJpeg(viewport, {
      quality: 0.95,
      backgroundColor: theme === "dark" ? "#121417" : "#ffffff",
    }).then((dataUrl) => {
      const link = document.createElement("a");
      link.download = "json-tree.jpeg";
      link.href = dataUrl;
      link.click();
    });
  };

  return (
    <div className={`app ${theme}`}>
      <h1>JSON Tree Visualizer</h1>

      <div className="actions">
        <label className="switch">
          <input
            id="theme-toggle"
            type="checkbox"
            checked={theme === "dark"}
            onChange={() => setTheme(theme === "light" ? "dark" : "light")}
          />
          <span className="slider"></span>
        </label>

        <button className="danger" onClick={reset}>
          Reset
        </button>
        <button className="primary" onClick={downloadJPEG}>
          Download JPEG
        </button>
      </div>

      <div className="layout">
        <div className="left">
          <textarea
            id="text-area"
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
          />
          <button className="primary" onClick={generate}>
            Generate Tree
          </button>
          <p className="msg">{msg}</p>
        </div>

        <div className="right">
          <div className="search-bar">
            <input
              id="input-data"
              placeholder="$.user.address.city"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button className="accent" onClick={searchNode}>
              Search
            </button>
          </div>

          <div className="tree" ref={flowRef}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodeClick={handleNodeClick}
              fitView
              style={{
                background: theme === "dark" ? "#1a1d21" : "#ffffff",
              }}
            >
              <Background color={theme === "dark" ? "#2c3137" : "#dfe6e9"} />
              <Controls />
            </ReactFlow>
          </div>
        </div>
      </div>
    </div>
  );
}
