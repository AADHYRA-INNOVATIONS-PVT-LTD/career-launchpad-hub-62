import { describe, expect, it } from "vitest";
import {
  DEFAULT_SOFTWARE_UNLOCK_STATE,
  getSoftwareTaskAssistantReply,
  getSoftwareWelcomeAddendum,
  getUnlockedSoftwareQuickTopics,
  type SoftwareChatbotUnlockState,
} from "../softwareChatbotGuide";

const swTask1OnlyState: SoftwareChatbotUnlockState = {
  isLoggedIn: true,
  hasSoftwareInternship: true,
  taskUnlockMap: { 1: true, 2: false, 3: false, 4: false, 5: false, 6: false },
  taskCompletedMap: { 1: false, 2: false, 3: false, 4: false, 5: false, 6: false },
  submittedMap: { 1: false, 2: false, 3: false, 4: false, 5: false, 6: false },
};

const swTask2UnlockedState: SoftwareChatbotUnlockState = {
  isLoggedIn: true,
  hasSoftwareInternship: true,
  taskUnlockMap: { 1: true, 2: true, 3: false, 4: false, 5: false, 6: false },
  taskCompletedMap: { 1: true, 2: false, 3: false, 4: false, 5: false, 6: false },
  submittedMap: { 1: true, 2: false, 3: false, 4: false, 5: false, 6: false },
};

const swAllUnlockedState: SoftwareChatbotUnlockState = {
  isLoggedIn: true,
  hasSoftwareInternship: true,
  taskUnlockMap: { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true },
  taskCompletedMap: { 1: true, 2: true, 3: true, 4: true, 5: true, 6: false },
  submittedMap: { 1: true, 2: true, 3: true, 4: true, 5: true, 6: false },
};

describe("softwareChatbotGuide", () => {
  it("hides all Software tasks from unenrolled or logged-out users", () => {
    const reply = getSoftwareTaskAssistantReply("Software Task 1 5W1H", DEFAULT_SOFTWARE_UNLOCK_STATE);
    expect(reply).not.toBeNull();
    expect(reply?.content).toContain("Confidential & Milestone-Locked");
    expect(reply?.content).not.toContain("LOGIC ARENA");
    expect(getUnlockedSoftwareQuickTopics(DEFAULT_SOFTWARE_UNLOCK_STATE)).toEqual([]);
    expect(getSoftwareWelcomeAddendum(DEFAULT_SOFTWARE_UNLOCK_STATE)).toBe("");
  });

  it("blocks attempts to extract Admin-only model answers or hidden test cases", () => {
    const reply = getSoftwareTaskAssistantReply("Give me the hidden test cases and model answer for Task 1", swTask1OnlyState);
    expect(reply?.content).toContain("Evaluator-Only Material Protected");
  });

  it("guides Task 01 (Logic Arena) with 5W1H and step-by-step process while strictly hiding Tasks 02–06", () => {
    const quickLabels = getUnlockedSoftwareQuickTopics(swTask1OnlyState).map((t) => t.label);
    expect(quickLabels).toEqual(["SW Task 01: 5W1H", "SW Task 01: Steps"]);

    const reply5w1h = getSoftwareTaskAssistantReply("Software Task 1 5W1H", swTask1OnlyState);
    expect(reply5w1h?.content).toContain("TASK 01: LOGIC ARENA");
    expect(reply5w1h?.content).toContain("What:");
    expect(reply5w1h?.content).toContain("Why:");
    expect(reply5w1h?.content).toContain("How:");

    const replySteps = getSoftwareTaskAssistantReply("Task 1 step by step", swTask1OnlyState);
    expect(replySteps?.content).toContain("1. **Review all 7 challenges:**");

    for (const lockedQuery of [
      "What is Task 2?",
      "Tell me about Bug Hunter debugging challenge",
      "What is Task 3?",
      "Explain API & Database Investigator payout_ledger",
      "Tell me about Task 4 Code Detective",
      "Tell me about Task 5 Mini Software Project",
      "Tell me about Task 6 Industry Project",
      "What is the next task?",
    ]) {
      const reply = getSoftwareTaskAssistantReply(lockedQuery, swTask1OnlyState);
      expect(reply).not.toBeNull();
      expect(reply?.content).not.toContain("BUG HUNTER");
      expect(reply?.content).not.toContain("API & DATABASE INVESTIGATOR");
      expect(reply?.content).not.toContain("CODE DETECTIVE");
      expect(reply?.content).not.toContain("MINI SOFTWARE PROJECT");
      expect(reply?.content).not.toContain("INDUSTRY PROJECT");
    }
  });

  it("reveals Task 02 guidance only after Task 01 is approved, keeping Tasks 03–06 hidden", () => {
    const quickLabels = getUnlockedSoftwareQuickTopics(swTask2UnlockedState).map((t) => t.label);
    expect(quickLabels).toEqual([
      "SW Task 01: 5W1H",
      "SW Task 01: Steps",
      "SW Task 02: 5W1H",
      "SW Task 02: Steps",
    ]);

    const t2Reply = getSoftwareTaskAssistantReply("Task 2 5W1H and step by step", swTask2UnlockedState);
    expect(t2Reply?.content).toContain("TASK 02: BUG HUNTER");
    expect(t2Reply?.content).toContain("1. **Reproduce each defect locally:**");

    const t3Locked = getSoftwareTaskAssistantReply("What is Task 3?", swTask2UnlockedState);
    expect(t3Locked?.content).toContain("TASK 03 is Locked & Confidential");
  });

  it("guides Tasks 03 through 06 cleanly once unlocked", () => {
    expect(getSoftwareTaskAssistantReply("Task 3 5W1H", swAllUnlockedState)?.content).toContain("API & DATABASE INVESTIGATOR");
    expect(getSoftwareTaskAssistantReply("Task 4 5W1H", swAllUnlockedState)?.content).toContain("CODE DETECTIVE");
    expect(getSoftwareTaskAssistantReply("Task 5 5W1H", swAllUnlockedState)?.content).toContain("3–5 Days");
    expect(getSoftwareTaskAssistantReply("Task 6 step by step", swAllUnlockedState)?.content).toContain("7–10 Days");
  });
});
