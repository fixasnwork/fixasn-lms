import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import TryoutReport from "./TryoutReport";
import type { AttemptWithTryout } from "@/hooks/useTryoutQueries";
import type { Question } from "@/lib/types";

afterEach(cleanup);
function data(): AttemptWithTryout {
  const questions: Question[] = Array.from({ length: 6 }, (_, index) => ({
    id: index, category: "TIU", topicId: index < 5 ? 1 : 2, topicName: index < 5 ? "Analogi" : "Numerik",
    question: "Contoh", correctAnswer: 0, questionImage: null, explanation: null, explanationImage: null,
    createdAt: "", updatedAt: "",
    options: [5, 0].map((tkpValue, i) => ({ id: i, questionId: index, optionIndex: i, optionText: String(i), optionImage: null, tkpValue })),
  }));
  return {
    attempt: { id: "attempt-1", userId: "user@test.id", tryoutId: 1, twkScore: 0, tiuScore: 5, tkpScore: 0, totalScore: 5,
      answers: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 0 }, raguRagu: {}, timeLeftSeconds: 300,
      createdAt: "2026-12-03T01:00:00Z", updatedAt: "2026-12-03T01:05:00Z", finishedAt: "2026-12-03T01:05:00Z" },
    tryout: { id: 1, name: "Tryout SKD", type: "SKD", questions, durationMin: 10, isTrial: false, sortOrder: 0, startDate: null, endDate: null, createdAt: "", updatedAt: "" },
  };
}

describe("TryoutReport", () => {
  it('displays saved historical scores and equivalent passing grades instead of recomputing category scores', () => {
    const props = data();
    props.tryout.passingGradeUsesCurrentQuestions = true;
    props.tryout.questions = (['TWK', 'TIU', 'TKP'] as const).map((category, index) => ({ ...props.tryout.questions[index], category, options: props.tryout.questions[index].options.map((option, i) => ({ ...option, tkpValue: category === 'TKP' ? i === 0 ? 5 : 1 : i === 0 ? 1 : 0 })) }));
    Object.assign(props.attempt, { twkScore: 13, tiuScore: 16, tkpScore: 166, totalScore: 195 });
    render(<TryoutReport {...props} />);
    const summary = within(screen.getByLabelText('Ringkasan raport'));
    expect(summary.getByText('Batas 13')).toBeInTheDocument();
    expect(summary.getByText('Batas 16')).toBeInTheDocument();
    expect(summary.getByText('Batas 166')).toBeInTheDocument();
    expect(summary.getAllByText('LOLOS')).toHaveLength(4);
    expect(summary.getAllByText('PASSING GRADE')).toHaveLength(4);
    expect(summary.getByText('195')).toBeInTheDocument();
    expect(summary.getByText('13')).toBeInTheDocument();
    expect(summary.getByText('16')).toBeInTheDocument();
    expect(summary.getByText('166')).toBeInTheDocument();
  });
  it('shows threshold and pass status in category cards as well as the overall card', () => {
    const props = data();
    props.tryout.passingGrade = { type: 'SKD', preset: 'custom', twk: 0, tiu: 6, tkp: 0 };
    render(<TryoutReport {...props} />);
    const summary = within(screen.getByLabelText('Ringkasan raport'));
    expect(summary.getByText('Batas 6')).toBeInTheDocument();
    expect(summary.getByText('Selisih -1')).toBeInTheDocument();
    expect(summary.getAllByText('BELUM LOLOS')).toHaveLength(2);
  });

  it('withholds passing labels for an explicitly configured but incompatible official preset', () => {
    const props = data();
    props.tryout.passingGrade = { type: 'SKD', preset: 'cpns-2026', twk: 65, tiu: 80, tkp: 166 };
    render(<TryoutReport {...props} />);
    expect(screen.getByText(/Skala atau jumlah soal belum sesuai preset CPNS/)).toBeInTheDocument();
    expect(screen.queryByText('Memenuhi PG')).toBeNull();
  });
  it("summarizes category scores and answer breakdowns alongside the total", () => {
    render(<TryoutReport {...data()} />);
    const summary = within(screen.getByLabelText("Ringkasan raport"));
    expect(summary.getByText("Total skor")).toBeInTheDocument();
    const counts = within(summary.getByLabelText("Rincian jawaban TIU"));
    expect(counts.getByText("Benar").nextElementSibling).toHaveTextContent("1");
    expect(counts.getByText("Salah").nextElementSibling).toHaveTextContent("5");
    expect(counts.getByText("Kosong").nextElementSibling).toHaveTextContent("0");
    expect(summary.queryByText("Waktu terpakai", { exact: true })).toBeNull();
  });

  it("summarizes TKP using answered and empty counts", () => {
    const props = data();
    props.tryout.questions = props.tryout.questions.map((question) => ({ ...question, category: "TKP", correctAnswer: null }));
    render(<TryoutReport {...props} />);
    const counts = within(screen.getByLabelText("Rincian jawaban TKP"));
    expect(counts.getByText("Terjawab").nextElementSibling).toHaveTextContent("6");
    expect(counts.getByText("Kosong").nextElementSibling).toHaveTextContent("0");
    expect(counts.queryByText("Terbaik")).toBeNull();
    expect(counts.queryByText("Poin lebih rendah")).toBeNull();
    expect(counts.queryByText("Salah")).toBeNull();
  });

  it("nests each topic under its category and opens categories with weak topics", () => {
    const props = data();
    props.tryout.questions[5] = { ...props.tryout.questions[5], category: "TWK", topicId: 1, topicName: "Nasionalisme" };
    render(<TryoutReport {...props} />);
    const tiuTopics = screen.getByRole("list", { name: "Topik TIU" });
    expect(within(tiuTopics).getByRole("heading", { name: "Analogi", level: 4 })).toBeInTheDocument();
    expect(within(tiuTopics).queryByText("Nasionalisme")).toBeNull();
    expect(tiuTopics.closest("details")).toHaveAttribute("open");
    expect(within(screen.getByLabelText("Topik TWK")).getByText("Nasionalisme")).toBeInTheDocument();
    expect(tiuTopics.querySelector("details")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Perlu perhatian" }));
    expect(screen.queryByRole("heading", { name: "TWK" })).toBeNull();
    expect(screen.getByRole("list", { name: "Topik TIU" })).toBeInTheDocument();
  });

  it("links topic analysis to the original attempt and recommends weak topics with enough evidence", () => {
    render(<TryoutReport {...data()} />);
    expect(screen.getByRole("heading", { name: "Pelajari kembali Analogi" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Pelajari kembali Numerik" })).toBeNull();
    expect(screen.getByRole("link", { name: "Lihat pembahasan TIU Analogi" })).toHaveAttribute("href", "/tryout/attempt-1?topic=TIU%3Aid-1");
    expect(screen.getByText("5 m 0 dtk")).toBeInTheDocument();
  });

  it("filters attention topics and sorts without changing the score", () => {
    render(<TryoutReport {...data()} />);
    fireEvent.click(screen.getByRole("button", { name: "Perlu perhatian" }));
    expect(within(screen.getByRole('region', { name: 'Rincian kategori dan topik' })).getByRole("meter", { name: "Capaian poin TIU" })).toHaveAttribute("aria-valuenow", "17");
    expect(screen.queryByRole("heading", { name: "Numerik" })).toBeNull();
    expect(screen.getByRole("button", { name: "Perlu perhatian" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Semua" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Urutan" }), { target: { value: "name" } });
    expect(screen.getByRole("heading", { name: "Numerik" })).toBeInTheDocument();
  });

  it("does not invent recommendations for small samples or missing weights", () => {
    const props = data();
    props.tryout.questions = props.tryout.questions.slice(0, 1);
    render(<TryoutReport {...props} />);
    expect(screen.queryByRole("heading", { name: "Pelajari kembali Analogi" })).toBeNull();
    expect(screen.getByText(/Topik yang perlu latihan masih memiliki sampel/)).toBeInTheDocument();
  });
});
