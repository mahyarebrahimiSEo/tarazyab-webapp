import { curriculumProperty } from "./curriculum.property";

export const curriculumService = {
  getTextbooks(filters: { grade?: number; stream?: string; q?: string }) {
    let list = curriculumProperty.loadTextbooks();
    if (filters.grade) list = list.filter((t) => t.grade === filters.grade);
    if (filters.stream) list = list.filter((t) => t.stream.includes(filters.stream!));
    if (filters.q) {
      const q = filters.q.toLowerCase();
      list = list.filter((t) => t.title.toLowerCase().includes(q));
    }
    return list;
  },

  getResources(filters: { grade?: number; stream?: string; publisher?: string; q?: string }) {
    let list = curriculumProperty.loadPrepResources();
    if (filters.grade) list = list.filter((r) => r.grade === filters.grade);
    if (filters.stream) list = list.filter((r) => r.stream.includes(filters.stream!) || r.stream.includes("مشترک"));
    if (filters.publisher) list = list.filter((r) => r.publisher.includes(filters.publisher!));
    if (filters.q) {
      const q = filters.q.toLowerCase();
      list = list.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.subject.toLowerCase().includes(q) ||
          r.publisher.toLowerCase().includes(q)
      );
    }
    return list;
  },
};
