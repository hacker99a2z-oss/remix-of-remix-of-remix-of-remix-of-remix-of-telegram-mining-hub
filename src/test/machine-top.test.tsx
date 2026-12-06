import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const animation = vi.hoisted(() => ({ top: vi.fn(), drum: vi.fn() }));
vi.mock("@/components/MachineGear", () => ({
  MachineGear: ({ on }: { on: boolean }) => { animation.top(on); return null; },
}));
vi.mock("@/components/MachineDrum", () => ({
  MachineDrum: ({ on }: { on: boolean }) => { animation.drum(on); return null; },
}));
import { MachineDrumLever } from "@/components/MachineDrumLever";
import { useRef, useState } from 'react';
import { createMiningRuntime } from '@/game/sim/mining-runtime';

function TestMachine() {
  const [on, setOn] = useState(false);
  const runtime = useRef(createMiningRuntime());
  return <MachineDrumLever on={on} onChange={setOn} miner={runtime} />;
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe("Selected machine part", () => {
  it("runs the top plate only while mining is ON", () => {
    render(<TestMachine />);
    expect(animation.top).toHaveBeenLastCalledWith(false);
    const lever = screen.getByRole("button");
    lever.setPointerCapture = vi.fn();
    fireEvent.pointerDown(lever, { clientX: 350, pointerId: 1 });
    fireEvent.pointerUp(lever, { clientX: 350, pointerId: 1 });
    expect(animation.top).toHaveBeenLastCalledWith(true);
    fireEvent.pointerDown(lever, { clientX: 350, pointerId: 1 });
    fireEvent.pointerUp(lever, { clientX: 350, pointerId: 1 });
    expect(animation.top).toHaveBeenLastCalledWith(false);
  });
  it("never starts the previously selected gold drum", () => {
    render(<TestMachine />);
    const lever = screen.getByRole("button");
    lever.setPointerCapture = vi.fn();
    fireEvent.pointerDown(lever, { clientX: 350, pointerId: 1 });
    fireEvent.pointerUp(lever, { clientX: 350, pointerId: 1 });
    expect(animation.top).toHaveBeenLastCalledWith(true);
    expect(animation.drum).not.toHaveBeenCalled();
  });
});