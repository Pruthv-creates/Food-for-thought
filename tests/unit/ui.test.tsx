import React, { useState } from "react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { BottomSheet, Button, Chip, Timer } from "@/components/ui";

describe("Button", () => {
  it("disables interaction and sets aria-busy when loading", () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Placing order
      </Button>,
    );

    const btn = screen.getByRole("button", { name: /placing order/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("respects disabled prop", () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Disabled
      </Button>,
    );

    const btn = screen.getByRole("button", { name: /disabled/i });
    expect(btn).toBeDisabled();
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("Chip", () => {
  it("toggles selection state when clicked", () => {
    function Harness() {
      const [selected, setSelected] = useState(false);
      return (
        <Chip
          diet="veg"
          selected={selected}
          onClick={() => setSelected((prev) => !prev)}
        >
          Veg only
        </Chip>
      );
    }

    render(<Harness />);
    const chip = screen.getByRole("button", { name: /veg only/i });
    expect(chip).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "false");
  });
});

describe("Timer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts down in mm:ss and turns urgent under 2 minutes", () => {
    const onExpire = vi.fn();
    render(<Timer seconds={122} onExpire={onExpire} />);

    const timer = screen.getByRole("timer");
    expect(timer).toHaveTextContent("02:02");
    expect(timer).toHaveAttribute("data-urgent", "false");

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(timer).toHaveTextContent("01:59");
    expect(timer).toHaveAttribute("data-urgent", "true");

    act(() => {
      vi.advanceTimersByTime(119000);
    });

    expect(timer).toHaveTextContent("00:00");
    expect(onExpire).toHaveBeenCalledTimes(1);
  });
});

describe("BottomSheet", () => {
  it("opens and closes via close button, backdrop, and Escape", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <BottomSheet open={false} onClose={onClose} title="Pool details">
        <p>Sheet content</p>
      </BottomSheet>,
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    rerender(
      <BottomSheet open={true} onClose={onClose} title="Pool details">
        <p>Sheet content</p>
      </BottomSheet>,
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Sheet content")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /close sheet/i }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId("bottom-sheet-backdrop"));
    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});

