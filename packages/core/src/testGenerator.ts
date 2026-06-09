import type { Note } from "./models";

export type QuestionType = "multiple-choice" | "written-recall" | "matching" | "true-false";

export interface TestConfig {
  questionTypes: QuestionType[];
  questionCount: number;
  matchingGroupSize: number;
}

export interface MultipleChoiceQuestion {
  type: "multiple-choice";
  noteId: string;
  prompt: string;
  choices: string[];
  correctIndex: number;
}

export interface WrittenRecallQuestion {
  type: "written-recall";
  noteId: string;
  prompt: string;
  answer: string;
}

export interface MatchingQuestion {
  type: "matching";
  pairs: Array<{ term: string; definition: string }>;
}

export interface TrueFalseQuestion {
  type: "true-false";
  noteId: string;
  term: string;
  definition: string;
  isCorrect: boolean;
}

export type Question =
  | MultipleChoiceQuestion
  | WrittenRecallQuestion
  | MatchingQuestion
  | TrueFalseQuestion;

export interface TestDocument {
  id: string;
  createdAt: number;
  questions: Question[];
  config: TestConfig;
}

export const DEFAULT_TEST_CONFIG: TestConfig = {
  questionTypes: ["multiple-choice", "written-recall", "true-false"],
  questionCount: 20,
  matchingGroupSize: 6,
};

// TODO (Phase 3): implement test generation algorithm
export function generateTest(_notes: Note[], _config: TestConfig): TestDocument {
  throw new Error("generateTest: not yet implemented");
}
