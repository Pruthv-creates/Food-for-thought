import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getActivePersona, invalidateApiCache, setActivePersona, setApiData, useApi } from "@/lib/client/api";

/** Each fetch waits until the test answers it. */
let waiting: { persona: string; answer: (text: string) => void }[] = [];
const fetcher = () => new Promise<string>((answer) => waiting.push({ persona: getActivePersona(), answer }));
const Show = ({ id = "name" }: { id?: string }) => {
  const { data, isLoading } = useApi("who", fetcher);
  return <p data-testid={id}>{isLoading ? "loading" : data}</p>;
};
const shown = (id = "name") => screen.getByTestId(id).textContent;
const answer = (i: number, text: string) => act(async () => waiting[i].answer(text));

beforeEach(() => {
  waiting = [];
  window.localStorage.clear();
  invalidateApiCache();
});
afterEach(cleanup);

describe("useApi", () => {
  it("never shows the previous persona's data, even when their answer comes last", async () => {
    render(<Show />);
    act(() => setActivePersona("meera"));
    expect(waiting.map((w) => w.persona)).toEqual(["riya", "meera"]);
    expect(shown()).toBe("loading");
    await answer(1, "Meera");
    await answer(0, "Riya");
    expect(shown()).toBe("Meera");
  });

  it("asks once for two components, and setApiData updates both", async () => {
    render(<><Show /><Show id="second" /></>);
    expect(waiting).toHaveLength(1);
    await answer(0, "Riya");
    expect([shown(), shown("second")]).toEqual(["Riya", "Riya"]);
    act(() => setApiData("who", "Riya S"));
    expect([shown(), shown("second")]).toEqual(["Riya S", "Riya S"]);
  });

  it("reloads what is on screen after invalidateApiCache", async () => {
    render(<Show />);
    await answer(0, "old");
    act(() => invalidateApiCache("who"));
    expect(waiting).toHaveLength(2);
    await answer(1, "new");
    expect(shown()).toBe("new");
  });
});
