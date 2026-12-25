/** The list of club members, used for their ID cards and their tees. It is kept out of Git. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const folder = join(dirname(fileURLToPath(import.meta.url)), "members");
export const list = join(folder, "list.csv");
const HEAD = "name,role,register_no,photo";

/** Rows of a CSV file, by column name. Values may be in quotes. */
function read(text) {
  const rows = [[""]];
  let quoted = false;
  for (const c of text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")) {
    const row = rows.at(-1);
    if (c === '"') quoted = !quoted;
    else if (c === "," && !quoted) row.push("");
    else if (c === "\n" && !quoted) rows.push([""]);
    else row[row.length - 1] += c;
  }
  const [head, ...body] = rows.map((row) => row.map((v) => v.trim()));
  const missing = HEAD.split(",").filter((name) => !head.includes(name));
  if (missing.length) throw new Error(`idcard/members/list.csv needs these columns in its first line: ${missing.join(", ")}`);
  return body.filter((row) => row.some(Boolean)).map((row) => Object.fromEntries(head.map((name, i) => [name, row[i] ?? ""])));
}

/** Everyone in the list. Makes an empty list the first time. */
export function readMembers() {
  mkdirSync(folder, { recursive: true });
  if (!existsSync(list)) writeFileSync(list, `${HEAD}\r\n`);
  return read(readFileSync(list, "utf8"));
}
