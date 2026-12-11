import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { categoryColor, color, font, radius, space, text, ui } from "../theme.js";
import { buildSkillGraph } from "../utils/skillGraph.js";

const LEGEND = [
  ["language", "Languages"],
  ["framework", "Frameworks"],
  ["tool", "Tools"],
  ["database", "Databases"],
  ["cloud", "Cloud"],
  ["ai", "AI / ML"],
  ["other", "Other"],
];

export default function SkillGraph({ skills = [], experience = [] }) {
  const svgRef = useRef(null);
  const containerRef = useRef(null);
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [width, setWidth] = useState(0);
  const graph = useMemo(() => buildSkillGraph(skills, experience), [skills, experience]);

  // Track container width so the graph redraws to fit (responsive)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(Math.round(el.getBoundingClientRect().width));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!skills.length || !svgRef.current || !width) return;

    const categories = categorizeSkills(skills);

    // Line = two skills used together in the same bullet (copied: d3 mutates link objects)
    const links = graph.links.map((l) => ({ ...l }));
    const linked = new Set(graph.links.flatMap((l) => [l.source, l.target]));

    // Size = number of bullets that mention the skill; unused skills get the minimum size
    const counts = Object.fromEntries(skills.map((s) => [s, graph.mentions[s]?.length || 0]));
    const maxCount = Math.max(1, ...Object.values(counts));
    const isNarrow = width < 500;
    const minR = isNarrow ? 5 : 6;
    const maxR = isNarrow ? 13 : 18;

    const nodes = skills.map((skill) => ({
      id: skill,
      category: categories[skill] || "other",
      size: minR + (maxR - minR) * Math.sqrt(counts[skill] / maxCount),
    }));

    const W = width;
    const H = isNarrow
      ? Math.max(360, Math.min(520, skills.length * 18 + 160))
      : Math.max(420, Math.min(600, skills.length * 20 + 200));

    d3.select(svgRef.current).selectAll("*").remove();

    const svg = d3.select(svgRef.current)
      .attr("viewBox", `0 0 ${W} ${H}`)
      .attr("width", W)
      .attr("height", H)
      .attr("role", "img")
      .attr("aria-label", `Skill graph with ${skills.length} skills`);

    const simulation = d3
      .forceSimulation(nodes)
      .force("link", d3.forceLink(links).id((d) => d.id).distance(isNarrow ? 60 : 90).strength(0.2))
      .force("charge", d3.forceManyBody().strength(isNarrow ? -160 : -300))
      .force("center", d3.forceCenter(W / 2, H / 2))
      .force("collision", d3.forceCollide().radius((d) => d.size + (isNarrow ? 22 : 28)))
      .force("x", d3.forceX(W / 2).strength(0.06))
      .force("y", d3.forceY(H / 2).strength(0.06))
      // Skills with no lines are pushed out to a ring at the edge
      .force("edge", d3.forceRadial(
        (d) => (linked.has(d.id) ? 0 : Math.min(W, H) / 2 - 36), W / 2, H / 2
      ).strength((d) => (linked.has(d.id) ? 0 : 0.5)));

    const link = svg.append("g")
      .selectAll("line").data(links).join("line")
      .attr("stroke", color.borderStrong)
      .attr("stroke-width", (d) => Math.min(3, d.weight));

    const node = svg.append("g")
      .selectAll("g").data(nodes).join("g")
      .attr("cursor", "pointer")
      .call(
        d3.drag()
          .on("start", (event, d) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x; d.fy = d.y;
          })
          .on("drag", (event, d) => { d.fx = event.x; d.fy = event.y; })
          .on("end", (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null; d.fy = null;
          })
      )
      .on("click", (_, d) => setSelectedSkill((p) => (p === d.id ? null : d.id)));

    node.append("circle")
      .attr("r", (d) => d.size)
      .attr("fill", (d) => categoryColor[d.category] || categoryColor.other)
      .attr("stroke", color.surface)
      .attr("stroke-width", 2);

    // Every node is labelled; a halo in the card colour keeps labels readable over lines
    node.append("text")
      .text((d) => d.id)
      .attr("text-anchor", "middle")
      .attr("dy", (d) => d.size + 14)
      .attr("fill", color.ink)
      .attr("font-size", isNarrow ? "11px" : "12px")
      .attr("font-family", font.body)
      .attr("stroke", color.surface)
      .attr("stroke-width", 3)
      .attr("paint-order", "stroke")
      .attr("pointer-events", "none");

    simulation.on("tick", () => {
      // Keep nodes and their labels inside the box
      for (const d of nodes) {
        const marginX = Math.min(W / 2, d.size + (isNarrow ? 30 : 40));
        d.x = Math.max(marginX, Math.min(W - marginX, d.x));
        d.y = Math.max(d.size + 8, Math.min(H - d.size - 24, d.y));
      }
      link
        .attr("x1", (d) => d.source.x).attr("y1", (d) => d.source.y)
        .attr("x2", (d) => d.target.x).attr("y2", (d) => d.target.y);
      node.attr("transform", (d) => `translate(${d.x},${d.y})`);
    });

    return () => simulation.stop();
  }, [skills, graph, width]);

  const selectedBullets = selectedSkill
    ? (graph.mentions[selectedSkill] || []).map((i) => graph.bullets[i])
    : [];

  if (!skills.length) return (
    <div style={ui.card}>
      <h2 style={{ ...text.h2, marginBottom: space.sm }}>Skill graph</h2>
      <p style={text.muted}>No skills were found in this resume, so there is nothing to graph.</p>
    </div>
  );

  return (
    <div style={{ ...ui.card, padding: 0, overflow: "hidden" }}>
      <div style={styles.header}>
        <h2 style={text.h2}>Skill graph</h2>
        <span style={text.small}>Click a skill to see where it is used.</span>
      </div>

      <ul style={styles.legend} aria-label="Skill categories">
        {LEGEND.map(([key, label]) => (
          <li key={key} style={styles.legendItem}>
            <span style={{ ...styles.legendDot, background: categoryColor[key] }} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>

      <div ref={containerRef} style={{ width: "100%", background: color.surface }}>
        <svg ref={svgRef} style={{ width: "100%", height: "auto", display: "block" }} />
      </div>

      <p style={styles.caption}>
        Size = bullets mentioning the skill. Line = used together in a bullet. Skills at the edge with no lines are listed but not used in any bullet.
      </p>

      {selectedSkill && (
        <div style={styles.panel} aria-live="polite">
          <div style={styles.panelHead}>
            <h3 style={text.h3}>
              {selectedSkill}
              <span style={styles.panelCount}>
                {selectedBullets.length} {selectedBullets.length === 1 ? "bullet" : "bullets"}
              </span>
            </h3>
            <button style={ui.buttonText} onClick={() => setSelectedSkill(null)}>Close</button>
          </div>
          {selectedBullets.length === 0 ? (
            <p style={text.muted}>Listed in skills, but not mentioned in any experience bullet.</p>
          ) : (
            <ul style={styles.panelList}>
              {selectedBullets.map((b, i) => (
                <li key={i} style={styles.panelItem}>
                  <p style={text.body}>{b.text}</p>
                  {(b.title || b.company) && (
                    <p style={text.small}>{[b.title, b.company].filter(Boolean).join(" · ")}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function categorizeSkills(skills) {
  const map = {};
  const rules = {
    language: ["python", "javascript", "typescript", "java", "c++", "c#", "go", "rust", "ruby", "swift", "kotlin", "r", "matlab", "scala", "php", "sql"],
    framework: ["react", "vue", "angular", "next", "django", "flask", "express", "spring", "fastapi", "tensorflow", "pytorch", "keras", "sklearn", "scikit", "llamaindex", "langchain"],
    tool: ["git", "docker", "kubernetes", "webpack", "vite", "jest", "figma", "jira", "linux", "bash", "terraform", "ansible", "cicd", "github"],
    database: ["mysql", "postgresql", "mongodb", "redis", "elasticsearch", "cassandra", "dynamodb", "sqlite", "firebase", "qdrant", "pinecone", "chroma"],
    cloud: ["aws", "azure", "gcp", "google cloud", "heroku", "vercel", "netlify", "s3", "ec2", "lambda"],
    ai: ["llm", "nlp", "rag", "prompt", "embedding", "vector", "openai", "gemini", "groq", "bert", "gpt", "machine learning", "deep learning", "xgboost"],
  };

  for (const skill of skills) {
    const s = skill.toLowerCase();
    let found = "other";
    for (const [cat, keywords] of Object.entries(rules)) {
      if (keywords.some((k) => s.includes(k))) { found = cat; break; }
    }
    map[skill] = found;
  }
  return map;
}

const styles = {
  header: {
    display: "flex", alignItems: "center", justifyContent: "space-between", gap: space.md, flexWrap: "wrap",
    padding: `${space.xl}px ${space.xl}px 0`,
  },
  panel: {
    borderTop: `1px solid ${color.border}`, background: color.bg,
    padding: `${space.lg}px ${space.xl}px ${space.xl}px`,
    display: "flex", flexDirection: "column", gap: space.md,
  },
  panelHead: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: space.md, flexWrap: "wrap" },
  panelCount: { fontFamily: font.mono, fontSize: 12, fontWeight: 400, color: color.inkSubtle, marginLeft: space.sm },
  panelList: { listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: space.sm },
  panelItem: {
    background: color.surface, border: `1px solid ${color.border}`, borderRadius: radius.sm,
    padding: `${space.sm + 2}px ${space.md}px`,
  },
  legend: {
    listStyle: "none", margin: 0, display: "flex", gap: `${space.xs}px ${space.lg}px`, flexWrap: "wrap",
    padding: `${space.md}px ${space.xl}px`,
  },
  legendItem: { display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: color.inkMuted },
  legendDot: { width: 10, height: 10, borderRadius: "50%", flexShrink: 0 },
  caption: {
    ...text.small, color: color.inkMuted,
    padding: `${space.md}px ${space.xl}px ${space.xl}px`, borderTop: `1px solid ${color.border}`,
  },
};
