import { afterEach, expect, test, vi } from "vitest";
import { Session } from "./session";
afterEach(() => vi.unstubAllGlobals());
test("names lock when play begins and unlock back in the lobby", () => {
  vi.stubGlobal("document", { addEventListener: vi.fn() });
  const session = new Session(() => {});
  session.setName("Ada");
  for (const phase of ["ask", "answer", "place", "adjust", "reveal", "over"] as const) {
    session.game.phase = phase;
    session.setName("Ben");
    expect(session.name).toBe("Ada");
  }
  session.game.phase = "lobby";
  session.setName("Kim");
  expect(session.name).toBe("Kim");
});
