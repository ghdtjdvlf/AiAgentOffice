import { existsSync, readdirSync, readFileSync } from "fs";
import { join } from "path";
import chokidar from "chokidar";

export interface SkillDefinition {
  id: string;
  name: string;
  role: string;
  description: string;
  color?: { primary: string; badge: string };
}

const skills = new Map<string, SkillDefinition>();

export function loadSkills(dir: string): void {
  if (!existsSync(dir)) return;

  for (const file of readdirSync(dir)) {
    if (!file.endsWith(".json")) continue;
    loadSkillFile(join(dir, file));
  }
}

function loadSkillFile(filePath: string): void {
  try {
    const raw = readFileSync(filePath, "utf-8");
    const skill = JSON.parse(raw) as SkillDefinition;
    if (skill.id && skill.name && skill.role) {
      skills.set(skill.id, skill);
      console.log(`[Skills] Loaded: ${skill.id} (${skill.name})`);
    }
  } catch (e) {
    console.error(`[Skills] Failed to load ${filePath}:`, e);
  }
}

export function watchSkillsDir(dir: string): void {
  if (!existsSync(dir)) return;

  chokidar.watch(join(dir, "*.json"), { ignoreInitial: true }).on("all", (event, filePath) => {
    if (event === "add" || event === "change") {
      loadSkillFile(filePath);
    } else if (event === "unlink") {
      // Remove skills that came from this file (match by filename -> skill id convention)
      const id = filePath.replace(/\\/g, "/").split("/").pop()?.replace(".json", "");
      if (id && skills.has(id)) {
        skills.delete(id);
        console.log(`[Skills] Removed: ${id}`);
      }
    }
  });

  console.log(`[Skills] Watching ${dir} for changes`);
}

export function getSkill(id: string): SkillDefinition | undefined {
  return skills.get(id);
}

export function getAllSkills(): SkillDefinition[] {
  return Array.from(skills.values());
}
