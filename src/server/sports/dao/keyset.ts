import { type Param } from "@/server/db";
import { type KeysetCursor, type SortOrder } from "../model";

export interface Where {
  clauses: string[];
  params: Param[];
}

export function newWhere(): Where {
  return { clauses: [], params: [] };
}

export function addClause(w: Where, clause: string, ...params: Param[]) {
  w.clauses.push(clause);
  w.params.push(...params);
}

export function addKeyset(w: Where, keyColumn: string, after: KeysetCursor | null, order: SortOrder) {
  if (!after) return;
  const cmp = order === "asc" ? ">" : "<";
  addClause(w, `(${keyColumn} ${cmp} ? OR (${keyColumn} = ? AND id ${cmp} ?))`, after.key, after.key, after.id);
}

export function whereSql(w: Where): string {
  return w.clauses.length ? `WHERE ${w.clauses.join(" AND ")}` : "";
}

export function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}
