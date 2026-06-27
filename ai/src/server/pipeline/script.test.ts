import { describe, it, expect } from "vitest";
import { buildScriptPrompt } from "./script";

describe("buildScriptPrompt", () => {
  it("targets an Indian male audience and the topic", () => {
    const { system, user } = buildScriptPrompt({ topic: "gym motivation" });
    expect(system.toLowerCase()).toContain("indian men");
    expect(system).toContain("35-45 words");
    expect(user).toContain("gym motivation");
  });
  it("includes trend context when provided", () => {
    const { user } = buildScriptPrompt({ topic: "x", trendContext: ["caption one", "caption two"] });
    expect(user).toContain("caption one");
    expect(user).toContain("caption two");
  });
  it("omits trend section when no context", () => {
    const { user } = buildScriptPrompt({ topic: "x" });
    expect(user.toLowerCase()).not.toContain("trending captions");
  });
});
