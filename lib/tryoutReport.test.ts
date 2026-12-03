import { describe, expect, it } from "vitest";
import { getTryoutReport, reportDuration, reportTopicKey } from "./tryoutReport";
import type { Question } from "./types";

function question(category: Question["category"], topicId: number | null = 1, weights: (number | null)[] = [5, 0]): Question {
  return {
    id: 1, category, topicId, topicName: topicId == null ? null : "Analogi",
    question: "Contoh", correctAnswer: category === "TKP" ? null : 0,
    questionImage: null, explanation: null, explanationImage: null, createdAt: "", updatedAt: "",
    options: weights.map((tkpValue, index) => ({ id: index, questionId: 1, optionIndex: index, optionText: String(index), optionImage: null, tkpValue })),
  };
}

describe("tryout report", () => {
  it("uses effective weights and includes empty answers in the maximum", () => {
    const result = getTryoutReport([question("TIU", 1, [10, 0]), question("TIU"), question("TIU")], { 0: 0, 1: 1, 2: -1 });
    expect(result).toMatchObject({ answered: 2, empty: 1, maxScore: 20 });
    expect(result.topics[0]).toMatchObject({ score: 10, maxScore: 20, percentage: 50, status: "practice", indices: [0, 1, 2] });
  });

  it("measures TKP points rather than binary correctness", () => {
    const result = getTryoutReport([question("TKP", 1, [5, 3]), question("TKP", 1, [5, 3])], { 0: 1, 1: 1 });
    expect(result.topics[0]).toMatchObject({ score: 6, maxScore: 10, percentage: 60, status: "practice" });
  });

  it("keeps categories and unassigned topics separate without losing original indices", () => {
    const questions = [question("TWK", null), question("TIU", null), question("TWK", null), question("SKB", 1)];
    const result = getTryoutReport(questions, { 0: 0, 1: 99 });
    expect(result.topics).toHaveLength(3);
    expect(result.topics[0]).toMatchObject({ name: "Belum dikelompokkan", indices: [0, 2], answered: 1, empty: 1 });
    expect(result.topics[1].empty).toBe(1);
    expect(reportTopicKey(questions[0])).not.toBe(reportTopicKey(questions[1]));
  });

  it("does not label incomplete or zero-maximum data as mastery", () => {
    const result = getTryoutReport([question("TIU"), { ...question("TIU", 1, [null, null]), correctAnswer: null }], { 0: 0, 1: 0 });
    expect(result.topics[0]).toMatchObject({ percentage: null, status: "insufficient", unscored: 1 });
    expect(getTryoutReport([], {})).toMatchObject({ categories: [], topics: [], answered: 0, empty: 0, maxScore: 0 });
  });

  it("supports legacy answer keys and SKB scoring", () => {
    expect(getTryoutReport([question("TIU", 1, [null, null])], { 0: 0 }).topics[0]).toMatchObject({ score: 1, maxScore: 1, percentage: 100 });
    expect(getTryoutReport([question("SKB", 1, [null, null])], { 0: 0 }).topics[0]).toMatchObject({ score: 5, maxScore: 5, percentage: 100 });
  });

  it("uses persisted countdown time and handles unavailable legacy timing", () => {
    expect(reportDuration(100, 2700)).toBe("55 m 0 dtk");
    expect(reportDuration(100, 0)).toBe("1 j 40 m");
    expect(reportDuration(100, null)).toBe("Belum tersedia");
    expect(reportDuration(100, 7000)).toBe("0 m 0 dtk");
  });
});
