import { describe, expect, it } from "vitest";
import {
  DEFAULT_HR_UNLOCK_STATE,
  getHrTaskAssistantReply,
  getHrWelcomeAddendum,
  getUnlockedHrQuickTopics,
  type HrChatbotUnlockState,
} from "../hrChatbotGuide";

const task1OnlyState: HrChatbotUnlockState = {
  isLoggedIn: true,
  hasHrInternship: true,
  task1Completed: false,
  task2Unlocked: false,
  task2Completed: false,
  task3Unlocked: false,
  task3Completed: false,
  task3SelectedOption: null,
  task1ApprovedCount: 1,
};

const task2UnlockedState: HrChatbotUnlockState = {
  ...task1OnlyState,
  task1Completed: true,
  task2Unlocked: true,
  task1ApprovedCount: 2,
  task2ApprovedCount: 3,
};

const task3UnlockedState: HrChatbotUnlockState = {
  ...task2UnlockedState,
  task2Completed: true,
  task3Unlocked: true,
  task2ApprovedCount: 8,
};

describe("hrChatbotGuide", () => {
  it("keeps all HR tasks hidden for logged-out or unenrolled users", () => {
    for (const q of ["Tell me about Task 1", "What is Task 2?", "Explain Task 3 options", "Task 1 5W1H"]) {
      const reply = getHrTaskAssistantReply(q, DEFAULT_HR_UNLOCK_STATE);
      expect(reply).not.toBeNull();
      expect(reply?.content).toContain("Confidential & Milestone-Locked");
      expect(reply?.content).not.toContain("Paid Software Intern Recruitment");
      expect(reply?.content).not.toContain("8–10 paid HR");
      expect(reply?.content).not.toContain("Working Project Submission");
    }

    expect(getUnlockedHrQuickTopics(DEFAULT_HR_UNLOCK_STATE)).toEqual([]);
    expect(getHrWelcomeAddendum(DEFAULT_HR_UNLOCK_STATE)).toBe("");
  });

  it("guides Task 1 with full 5W1H and step-by-step when Task 1 is open, and strictly hides Task 2 and Task 3", () => {
    const quickTopics = getUnlockedHrQuickTopics(task1OnlyState).map((t) => t.label);
    expect(quickTopics).toEqual(["Task 1: 5W1H Guide", "Task 1: Step-by-Step"]);

    const reply5w1h = getHrTaskAssistantReply("Task 1 5W1H", task1OnlyState);
    expect(reply5w1h?.content).toContain("What:");
    expect(reply5w1h?.content).toContain("Why:");
    expect(reply5w1h?.content).toContain("Who:");
    expect(reply5w1h?.content).toContain("When:");
    expect(reply5w1h?.content).toContain("Where:");
    expect(reply5w1h?.content).toContain("How:");
    expect(reply5w1h?.content).toContain("5 Days");

    const replySteps = getHrTaskAssistantReply("Task 1 step by step", task1OnlyState);
    expect(replySteps?.content).toContain("1. **Identify candidates:**");
    expect(replySteps?.content).toContain("7. **Track & request approval:**");

    // Asking directly or indirectly about locked Task 2 or Task 3 reveals ZERO spoilers
    for (const probe of [
      "What is Task 2?",
      "Tell me about paid HR intern recruitment 8-10 interns",
      "What is the next task?",
      "What are the options in Task 3?",
      "Tell me about working project or client onboarding",
    ]) {
      const lockedReply = getHrTaskAssistantReply(probe, task1OnlyState);
      expect(lockedReply).not.toBeNull();
      expect(lockedReply?.content).not.toContain("8–10");
      expect(lockedReply?.content).not.toContain("Working Project Submission");
      expect(lockedReply?.content).not.toContain("100 technical interviewers");
      expect(lockedReply?.content).not.toContain("Client Onboarding");
    }
  });

  it("guides both Task 1 and Task 2 when Task 2 is unlocked, while keeping Task 3 hidden", () => {
    const quickTopics = getUnlockedHrQuickTopics(task2UnlockedState).map((t) => t.label);
    expect(quickTopics).toEqual([
      "Task 1: 5W1H Guide",
      "Task 1: Step-by-Step",
      "Task 2: 5W1H Guide",
      "Task 2: Step-by-Step",
    ]);

    const t2Reply = getHrTaskAssistantReply("Guide me step by step on Task 2 5W1H", task2UnlockedState);
    expect(t2Reply?.content).toContain("TASK 2 — Paid HR Intern Recruitment");
    expect(t2Reply?.content).toContain("5 Days (Days 6–10)");
    expect(t2Reply?.content).toContain("What:");
    expect(t2Reply?.content).toContain("1. **Source 8–10+ HR candidates:**");

    const t3Locked = getHrTaskAssistantReply("What is Task 3?", task2UnlockedState);
    expect(t3Locked?.content).toContain("Task 3 is Locked & Confidential");
    expect(t3Locked?.content).not.toContain("Working Project Submission");
    expect(t3Locked?.content).not.toContain("Interviewer Recruitment");
    expect(t3Locked?.content).not.toContain("Client Onboarding");
  });

  it("guides Task 3 (10 Days) and tailored options once Task 3 is unlocked, while hiding Task 4", () => {
    const quickTopics = getUnlockedHrQuickTopics(task3UnlockedState).map((t) => t.label);
    expect(quickTopics).toContain("Task 3: 5W1H Guide");
    expect(quickTopics).toContain("Task 3: Step-by-Step");

    const t3Overview = getHrTaskAssistantReply("Task 3 5W1H", task3UnlockedState);
    expect(t3Overview?.content).toContain("10 Days (Days 11–20)");
    expect(t3Overview?.content).toContain("What:");

    const t3Option1 = getHrTaskAssistantReply("Task 3 Option 1", task3UnlockedState);
    expect(t3Option1?.content).toContain("Working Project Submission");

    const lockedSelectionState: HrChatbotUnlockState = {
      ...task3UnlockedState,
      task3SelectedOption: "recruit_interviewers",
    };
    const tailoredT3 = getHrTaskAssistantReply("How to do Task 3?", lockedSelectionState);
    expect(tailoredT3?.content).toContain("Your Locked Track:");
    expect(tailoredT3?.content).toContain("Option 2: Interviewer Recruitment");

    const t4Locked = getHrTaskAssistantReply("What is Task 4?", lockedSelectionState);
    expect(t4Locked?.content).toContain("Task 4 is Not Unlocked");
  });

  it("returns null for non-HR general topics so standard FAQs continue to respond", () => {
    expect(getHrTaskAssistantReply("Course Fees", task1OnlyState)).toBeNull();
    expect(getHrTaskAssistantReply("Placement Process", DEFAULT_HR_UNLOCK_STATE)).toBeNull();
  });
});
