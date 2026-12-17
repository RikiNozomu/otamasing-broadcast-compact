/** Text shown on pills: the grade label and the Fav ordinal. */
import { GRADE_COLOR } from "@talkmazing/broadcast-shared/lib/colors";
import type { Grade, Race, Style } from "./model";

export function gradeLabel(r: Pick<Race, "grade" | "jump">, s: Pick<Style, "gradeStyle">): string {
  if (!r.grade) return "";
  const roman = { G1: "GI", G2: "GII", G3: "GIII", Jpn1: "JpnI", Jpn2: "JpnII", Jpn3: "JpnIII", L: "LR", OP: "OP" }, intl = { G1: "G1", G2: "G2", G3: "G3", Jpn1: "Jpn1", Jpn2: "Jpn2", Jpn3: "Jpn3", L: "L", OP: "OP" };
  return (r.jump ? "J-" : "") + (s.gradeStyle === "jra" ? roman : intl)[r.grade];
}

/** Pill colour of a race grade: JpnI/II/III share the colours of GI/II/III. */
export const gradeColor = (g: Grade) => GRADE_COLOR[g.replace(/^Jpn/, "G")];

export const ordinal = (n: number) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
