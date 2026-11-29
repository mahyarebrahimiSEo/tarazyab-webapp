import fs from "fs";
import path from "path";

interface TextbookItem {
  id: string;
  title: string;
  grade: number;
  stream: string;
  code: string;
  type: string;
  chapters_count?: number;
}

interface ResourceItem {
  id: string;
  title: string;
  publisher: string;
  series: string;
  grade: number;
  stream: string;
  subject: string;
  purpose: string;
  level: string;
  description: string;
}

let cachedTextbooks: TextbookItem[] | null = null;
let cachedResources: ResourceItem[] | null = null;

function resolveDataPath(filename: string) {
  return path.resolve(__dirname, "../../../../../data", filename);
}

export const curriculumProperty = {
  loadTextbooks(): TextbookItem[] {
    if (cachedTextbooks) return cachedTextbooks;
    try {
      const raw = fs.readFileSync(resolveDataPath("curriculum_textbooks_database.json"), "utf-8");
      const parsed = JSON.parse(raw);
      cachedTextbooks = Array.isArray(parsed.textbooks) ? parsed.textbooks : [];
    } catch {
      cachedTextbooks = [
        { id: "bio_12", title: "زیست‌شناسی ۳", grade: 12, stream: "تجربی", code: "112216", type: "specialized" },
        { id: "phys_12", title: "فیزیک ۳ (تجربی)", grade: 12, stream: "تجربی", code: "112214", type: "specialized" },
        { id: "chem_12", title: "شیمی ۳", grade: 12, stream: "تجربی", code: "112210", type: "specialized" },
        { id: "math_12", title: "ریاضی ۳", grade: 12, stream: "تجربی", code: "112211", type: "specialized" },
      ];
    }
    return cachedTextbooks!;
  },

  loadPrepResources(): ResourceItem[] {
    if (cachedResources) return cachedResources;
    try {
      const raw = fs.readFileSync(resolveDataPath("prep_resources_database.json"), "utf-8");
      const parsed = JSON.parse(raw);
      cachedResources = Array.isArray(parsed.resources) ? parsed.resources : [];
    } catch {
      cachedResources = [];
    }
    return cachedResources!;
  },
};
