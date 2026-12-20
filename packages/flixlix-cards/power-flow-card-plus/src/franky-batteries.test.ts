import { describe, expect, test } from "vite-plus/test";
import { configuredBatteries, readBattery, summarizeBatteries } from "./franky-batteries";

describe("multiple battery power", () => {
  const values: Record<string, number | null> = {
    balcony: -500, garage: 300, balconySoc: 80, garageSoc: 60,
    charge: 100, discharge: 200, missing: null,
  };
  const read = (entity: string) => values[entity] ?? null;

  test("opposing directions preserve branch readings and balance the shared net exchange", () => {
    const balcony = readBattery({ entity: "balcony", state_of_charge: "balconySoc", capacity_kwh: 6 }, read, read);
    const garage = readBattery({ entity: "garage", state_of_charge: "garageSoc", capacity_kwh: 4 }, read, read);
    expect(balcony).toMatchObject({ charge: 500, discharge: 0, stored: 4.8 });
    expect(garage).toMatchObject({ charge: 0, discharge: 300, stored: 2.4 });
    expect(summarizeBatteries([balcony, garage])).toMatchObject({
      charge: 500, discharge: 300, netCharge: 200, netDischarge: 0, capacity: 10,
    });
    expect(summarizeBatteries([balcony, garage]).soc).toBeCloseTo(72);
  });

  test("split sensors use production for charge and consumption for discharge", () => {
    expect(readBattery({ entity: { production: "charge", consumption: "discharge" } }, read, read))
      .toMatchObject({ charge: 100, discharge: 200 });
  });

  test("signed readings respect inversion and tolerance", () => {
    expect(readBattery({ entity: "garage", invert_state: true }, read, read))
      .toMatchObject({ charge: 300, discharge: 0 });
    expect(readBattery({ entity: "garage", display_zero_tolerance: 300 }, read, read))
      .toMatchObject({ charge: 0, discharge: 0 });
  });

  test("unavailable measurements are not reported as zero or a complete average", () => {
    const missing = readBattery({ entity: "missing", state_of_charge: "missing", capacity_kwh: 4 }, read, read);
    const balcony = readBattery({ entity: "balcony", state_of_charge: "balconySoc", capacity_kwh: 6 }, read, read);
    expect(missing).toMatchObject({ charge: null, discharge: null, soc: null, stored: null });
    expect(summarizeBatteries([missing, balcony])).toMatchObject({
      soc: null, stored: null, completePower: false, anyPower: true, netCharge: 500,
    });
    expect(summarizeBatteries([missing]).anyPower).toBe(false);
  });

  test("four batteries are supported, duplicates and more than four are rejected", () => {
    const batteries = [1, 2, 3, 4].map((id) => ({ entity: String(id) }));
    expect(configuredBatteries(batteries)).toHaveLength(4);
    expect(() => configuredBatteries([...batteries, { entity: "5" }])).toThrow();
    expect(() => configuredBatteries([{ entity: "balcony" }, { entity: "balcony" }])).toThrow();
    expect(configuredBatteries([{}, { entity: "garage" }])).toHaveLength(1);
  });
});
