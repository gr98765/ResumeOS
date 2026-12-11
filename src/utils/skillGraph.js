// skillGraph.js: pure helpers that turn skills + experience bullets into graph data.

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Case-insensitive whole-word match. Works for skills with symbols like "C++" or "Node.js".
export function mentionsSkill(text, skill) {
    const s = String(skill || "").trim();
    if (!s) return false;
    const re = new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(s)}(?![A-Za-z0-9])`, "i");
    return re.test(String(text || ""));
}

// Returns every bullet with its role, which bullets mention each skill,
// and a link for each pair of skills that appear together in at least one bullet.
export function buildSkillGraph(skills = [], experience = []) {
    const bullets = experience.flatMap((exp) =>
        (exp.bullets || []).map((text) => ({ text, title: exp.title, company: exp.company }))
    );

    const mentions = {};
    for (const skill of skills) {
        mentions[skill] = bullets
            .map((b, i) => (mentionsSkill(b.text, skill) ? i : -1))
            .filter((i) => i !== -1);
    }

    const links = [];
    for (let i = 0; i < skills.length; i++) {
        for (let j = i + 1; j < skills.length; j++) {
            const a = new Set(mentions[skills[i]]);
            const shared = mentions[skills[j]].filter((idx) => a.has(idx)).length;
            if (shared > 0) links.push({ source: skills[i], target: skills[j], weight: shared });
        }
    }

    return { bullets, mentions, links };
}
