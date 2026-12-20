import type { FrankyBattery } from "@flixlix-cards/shared/types";

type Reader = (entity: string) => number | null;

export type BatteryReading = {
  config: FrankyBattery;
  charge: number | null;
  discharge: number | null;
  soc: number | null;
  capacity: number | null;
  stored: number | null;
};

export const batteryPowerEntities = (battery: FrankyBattery): string[] => {
  const entity = battery.entity;
  return (typeof entity === "string" ? [entity] : [entity?.production, entity?.consumption]).filter(
    (id): id is string => !!id
  );
};

export const configuredBatteries = (batteries: FrankyBattery[] | undefined): FrankyBattery[] => {
  if (!batteries) {
    return [];
  }
  if (!Array.isArray(batteries) || batteries.length > 4) {
    throw new Error("Frankys Power Flow Card Plus supports up to four batteries.");
  }
  const configured = batteries.filter((battery) => batteryPowerEntities(battery).length > 0);
  const ids = configured.flatMap(batteryPowerEntities);
  if (new Set(ids).size !== ids.length) {
    throw new Error("Each battery power sensor may only be assigned once.");
  }
  return configured;
};

const finite = (value: number | null): number | null =>
  value !== null && Number.isFinite(value) ? value : null;

const positive = (value: number | null, tolerance: number): number | null =>
  value === null ? null : value <= tolerance ? 0 : value;

const readDirections = (config: FrankyBattery, readPower: Reader) => {
  const tolerance = Math.max(0, config.display_zero_tolerance ?? 0);
  const entity = config.entity;
  let charge: number | null;
  let discharge: number | null;
  if (typeof entity === "string") {
    const value = finite(readPower(entity));
    const signed = value === null ? null : value * (config.invert_state ? -1 : 1);
    charge = positive(signed === null ? null : -signed, tolerance);
    discharge = positive(signed, tolerance);
  } else {
    charge = positive(entity?.production ? finite(readPower(entity.production)) : 0, tolerance);
    discharge = positive(
      entity?.consumption ? finite(readPower(entity.consumption)) : 0,
      tolerance
    );
  }
  return { charge, discharge };
};

export const readBattery = (
  config: FrankyBattery,
  readPower: Reader,
  readSoc: Reader
): BatteryReading => {
  const { charge, discharge } = readDirections(config, readPower);
  const rawSoc = config.state_of_charge ? finite(readSoc(config.state_of_charge)) : null;
  const soc = rawSoc !== null && rawSoc >= 0 && rawSoc <= 100 ? rawSoc : null;
  const capacity =
    typeof config.capacity_kwh === "number" &&
    Number.isFinite(config.capacity_kwh) &&
    config.capacity_kwh > 0
      ? config.capacity_kwh
      : null;
  return {
    config,
    charge,
    discharge,
    soc,
    capacity,
    stored: capacity !== null && soc !== null ? (capacity * soc) / 100 : null,
  };
};

export const summarizeBatteries = (batteries: readonly BatteryReading[]) => {
  const charge = batteries.reduce((sum, battery) => sum + (battery.charge ?? 0), 0);
  const discharge = batteries.reduce((sum, battery) => sum + (battery.discharge ?? 0), 0);
  const completePower = batteries.every(
    (battery) => battery.charge !== null && battery.discharge !== null
  );
  const anyPower = batteries.some(
    (battery) =>
      (typeof battery.config.entity === "string" && battery.charge !== null) ||
      (typeof battery.config.entity === "object" &&
        ((!!battery.config.entity.production && battery.charge !== null) ||
          (!!battery.config.entity.consumption && battery.discharge !== null)))
  );
  const completeSoc = batteries.length > 0 && batteries.every((battery) => battery.soc !== null);
  const completeCapacity =
    batteries.length > 0 && batteries.every((battery) => battery.capacity !== null);
  const capacity = completeCapacity
    ? batteries.reduce((sum, battery) => sum + (battery.capacity ?? 0), 0)
    : null;
  const stored =
    completeSoc && completeCapacity
      ? batteries.reduce((sum, battery) => sum + (battery.stored ?? 0), 0)
      : null;
  const soc = completeSoc
    ? stored !== null && capacity !== null
      ? (stored / capacity) * 100
      : batteries.reduce((sum, battery) => sum + (battery.soc ?? 0), 0) / batteries.length
    : null;
  return {
    charge,
    discharge,
    capacity,
    stored,
    soc,
    completePower,
    anyPower,
    // Only the net exchange crosses the shared battery bus; the branch readings retain both directions.
    netCharge: Math.max(0, charge - discharge),
    netDischarge: Math.max(0, discharge - charge),
  };
};

export const batteryIconForSoc = (soc: number | null): string =>
  soc === null
    ? "mdi:battery-unknown"
    : soc > 72
      ? "mdi:battery-high"
      : soc > 44
        ? "mdi:battery-medium"
        : soc > 16
          ? "mdi:battery-low"
          : "mdi:battery-outline";

export const batteryLabels = (language: string | undefined) => {
  const german = language?.startsWith("de");
  return german
    ? {
        total: "Speicher gesamt",
        partial: "Teilwerte",
        battery: "Speicher",
        charge: "Laden",
        discharge: "Entladen",
        unavailable: "Nicht verfügbar",
        stored: "Gespeichert",
        separate: "Einzeln",
        combined: "Kombiniert",
        add: "Speicher hinzufügen",
        remove: "Entfernen",
      }
    : {
        total: "Total storage",
        partial: "Partial readings",
        battery: "Battery",
        charge: "Charging",
        discharge: "Discharging",
        unavailable: "Unavailable",
        stored: "Stored",
        separate: "Separate",
        combined: "Combined",
        add: "Add battery",
        remove: "Remove",
      };
};
