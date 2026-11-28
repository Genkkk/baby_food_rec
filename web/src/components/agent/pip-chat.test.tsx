import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { askPip, openPip } from "@/lib/pip-bus";
import type { AgentController, ChatMessage } from "@/lib/use-agent";
import { PipChat } from "./pip-chat";

let agent: AgentController;
vi.mock("@/lib/use-agent", () => ({ useAgent: () => agent }));
vi.mock("@/lib/track", () => ({ track: vi.fn(), setTrackDeviceId: vi.fn(), flush: vi.fn() }));

function makeAgent(over: Partial<AgentController> = {}): AgentController {
  return {
    messages: [],
    sending: false,
    suggestions: ["What's for lunch?", "Swap dinner"],
    pendingConfirmation: null,
    lastApplied: null,
    send: vi.fn(async () => undefined),
    confirm: vi.fn(async () => undefined),
    dismissConfirmation: vi.fn(),
    clearApplied: vi.fn(),
    reset: vi.fn(),
    ...over,
  };
}

const parent = (id: string, text: string): ChatMessage => ({ id, role: "parent", text, at: "" });
const pip = (id: string, text: string, reply?: ChatMessage["reply"]): ChatMessage => ({ id, role: "pip", text, reply, at: "" });

function open() {
  render(<PipChat />);
  act(() => openPip());
  return screen.getByRole("dialog", { name: "Ask Pip" });
}

beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((q: string) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  agent = makeAgent();
});

describe("PipChat", () => {
  it("opens from the bus with a welcome and suggested prompts that send", () => {
    const dialog = open();
    expect(within(dialog).getByText("Hi, I'm Pip.")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Swap dinner" }));
    expect(agent.send).toHaveBeenCalledWith("Swap dinner");
  });

  it("sends from the composer and clears it; send is disabled while empty", () => {
    const dialog = open();
    const send = within(dialog).getByRole("button", { name: "Send" });
    expect(send).toBeDisabled();
    const input = within(dialog).getByRole("textbox", { name: "Message Pip" });
    fireEvent.change(input, { target: { value: "Can baby have honey?" } });
    fireEvent.click(send);
    expect(agent.send).toHaveBeenCalledWith("Can baby have honey?");
    expect(input).toHaveValue("");
  });

  it("askPip opens the sheet and sends straight away", () => {
    render(<PipChat />);
    act(() => askPip("Log lunch: loved it"));
    expect(screen.getByRole("dialog", { name: "Ask Pip" })).toBeInTheDocument();
    expect(agent.send).toHaveBeenCalledWith("Log lunch: loved it");
  });

  it("shows the typing state while Pip is thinking", () => {
    agent = makeAgent({ messages: [parent("a", "Swap dinner")], sending: true });
    const dialog = open();
    expect(within(dialog).getByRole("status", { name: "Pip is typing" })).toBeInTheDocument();
    expect(within(dialog).getByText("Thinking")).toBeInTheDocument();
  });

  it("asks before logging a reaction, naming the change, and keeps Pip's safety words verbatim", () => {
    const words = "If your baby shows signs of a serious reaction — swelling, difficulty breathing, repeated vomiting — call emergency services now.";
    agent = makeAgent({
      messages: [parent("a", "She got hives after peanut"), pip("b", words, { message: words, actions: [], suggestions: [], needsConfirmation: { type: "reaction", group: "peanut" } } as never)],
      pendingConfirmation: { type: "reaction", group: "peanut" },
    });
    const dialog = open();
    expect(within(dialog).getByText(words)).toBeInTheDocument();
    const confirm = within(dialog).getByRole("alertdialog", { name: "Confirm" });
    expect(within(confirm).getByText("Add peanut to the avoid list?")).toBeInTheDocument();
    fireEvent.click(within(confirm).getByRole("button", { name: "Yes, do it" }));
    expect(agent.confirm).toHaveBeenCalledWith({ type: "reaction", group: "peanut" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Not now" }));
    expect(agent.dismissConfirmation).toHaveBeenCalled();
  });

  it("confirms an applied change and undoes it", () => {
    const undo = vi.fn();
    agent = makeAgent({
      messages: [parent("a", "Swap dinner"), pip("b", "Done, dinner is now salmon.", { message: "", actions: [{ type: "swap", slot: "dinner" }], suggestions: [] } as never)],
      lastApplied: { label: "Swapped dinner", undo },
    });
    const dialog = open();
    const result = within(dialog).getByLabelText("Result");
    expect(result).toHaveTextContent("Done: Swapped dinner");
    fireEvent.click(within(result).getByRole("button", { name: "Undo" }));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(agent.clearApplied).toHaveBeenCalled();
    expect(within(dialog).getByLabelText("Result")).toHaveTextContent("Undone");
  });

  it("shows a network error with Try again, resending the last question", () => {
    agent = makeAgent({
      messages: [parent("a", "What's for lunch?"), pip("b", "I couldn't reach the planner just now. Try again.")],
    });
    const dialog = open();
    expect(within(dialog).getByRole("alert")).toHaveTextContent("I couldn't reach the planner");
    fireEvent.click(within(dialog).getByRole("button", { name: "Try again" }));
    expect(agent.send).toHaveBeenCalledWith("What's for lunch?");
  });

  it("answers can-eat questions with the food, a verdict and the engine note", () => {
    agent = makeAgent({
      messages: [
        parent("a", "Can baby have honey?"),
        pip("b", "Not honey yet.", {
          message: "Not honey yet.",
          actions: [{ type: "answer", topic: "can_eat", facts: [{ foodId: "honey", verdict: "never", fromAgeMonths: 12, note: "No honey before 12 months." }] }],
          suggestions: [],
        } as never),
      ],
    });
    const dialog = open();
    const facts = within(dialog).getByRole("list", { name: "Food checks" });
    expect(within(facts).getByText("Never")).toBeInTheDocument();
    expect(within(facts).getByText("No honey before 12 months.")).toBeInTheDocument();
    expect(within(facts).getByText("from 12 months")).toBeInTheDocument();
  });
});
