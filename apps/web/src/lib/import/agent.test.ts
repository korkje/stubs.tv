import { describe, expect, it } from "vitest";
import { agentTask, readAnswers } from "./agent";
import { queueAnswers } from "./rows";
import type { OpenLine } from "./types";

const line = (n: number, title: string): OpenLine => ({
  line: n,
  title,
  type: null,
  season: null,
  episode: null,
  episodeTitle: null,
  year: null,
  watchedOn: "2024-05-01",
});

const open = new Set([12, 15, 16]);

describe("agentTask", () => {
  const task = agentTask("Netflix", [
    line(12, "Havnelys: Sesong 1: Salt"),
    line(15, 'Papirmåne, "del 2"'),
  ]);

  it("shows an example answer that is read in full", () => {
    const example = task.slice(task.indexOf("## Your answer"));
    const read = readAnswers(example, open)!;
    expect(read.unusable).toBe(0);
    expect(read.answers).toHaveLength(3);
    expect(read.answers[2].title).toBe("Good Night, and Good Luck.");
    expect(read.answers[1]).toMatchObject({
      type: "episode",
      season: 1,
      episode: 2,
      episodeTitle: "Half Loop",
    });
  });

  it("lists the lines, with only the columns that say something", () => {
    expect(task).toContain(
      'line,title,watched_on\n12,Havnelys: Sesong 1: Salt,2024-05-01\n15,"Papirmåne, ""del 2""",2024-05-01\n'
    );
  });
});

describe("readAnswers", () => {
  it("finds the list among the talk, fenced or not", () => {
    const csv =
      "line,title,type,season,episode,episode_title,year\n12,Harbour Lights,episode,1,2,Salt,";
    for (const text of [
      `Here you go!\n\n\`\`\`csv\n${csv}\n\`\`\`\nI left out 15.`,
      `Here you go!\n${csv}\n\nI left out line 15, sorry.`,
      csv.replaceAll(",", "\t"),
    ])
      expect(readAnswers(text, open)).toMatchObject({
        answers: [{ line: 12, title: "Harbour Lights", episode: 2 }],
        unusable: 0,
      });
    expect(readAnswers("I could not find any of them.", open)).toBeNull();
  });

  it("counts what it can't use, and passes over what was left blank", () => {
    const read = readAnswers(
      [
        "line,title,season",
        "12,Harbour Lights,1",
        "12,Paper Moonrise,1", // a second answer
        "99,Paper Moonrise,1", // not an open line
        "15,Paper Moonrise,two",
        "15,Paper, Moonrise,1", // a comma without quotation marks
        "16,,",
      ].join("\n"),
      open
    )!;
    expect(read.answers.map((a) => a.line)).toEqual([12]);
    expect(read.unusable).toBe(4);
  });
});

describe("queueAnswers", () => {
  const answer = (n: number, title: string) => ({ line: n, title });

  it("groups them by show", () => {
    expect(
      queueAnswers([
        answer(12, "Harbour Lights"),
        answer(15, "Paper Moonrise"),
        answer(16, "Harbour Lights"),
      ]).map(({ id, group }) => [id, group])
    ).toEqual([
      [12, 0],
      [16, 0],
      [15, 1],
    ]);
  });

  it("refuses what our own page would never send", () => {
    for (const bad of [
      [],
      [{ title: "Salt" }],
      [answer(12, "")],
      [answer(12, "Salt"), answer(12, "Lamp")],
    ])
      expect(() => queueAnswers(bad)).toThrow();
  });
});
