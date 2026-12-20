import type { FrankyBattery, PowerFlowCardPlusConfig } from "@flixlix-cards/shared/types";
import type { ValueChangedEvent } from "@flixlix-cards/shared/ui-editor/ha-form";
import type { HomeAssistant } from "custom-card-helpers";
import { html, nothing } from "lit";
import { batteryLabels } from "../franky-batteries";

type UpdateConfig = (config: PowerFlowCardPlusConfig) => void;

const addBattery = (config: PowerFlowCardPlusConfig, setBatteries: (batteries: FrankyBattery[]) => void): void => {
    const current = config.entities.batteries ?? [];
    const legacy = config.entities.battery;
    if (current.length === 0 && legacy?.entity) {
      setBatteries([
        {
          name: typeof legacy.name === "string" ? legacy.name : undefined,
          entity: legacy.entity,
          state_of_charge: legacy.state_of_charge,
          invert_state: legacy.invert_state,
          display_zero_tolerance: legacy.display_zero_tolerance,
          icon: legacy.icon,
        },
        {},
      ]);
    } else if (current.length < 4) {
      setBatteries([...current, {}]);
    }
  };


const batterySchema = (de: boolean) => [
      { name: "name", label: "Name", selector: { text: {} } },
      {
        name: "power",
        label: de ? "Leistung (vorzeichenbehaftet)" : "Signed power",
        selector: { entity: {} },
      },
      {
        name: "charge",
        label: de ? "Ladeleistung (alternativ)" : "Charge power (alternative)",
        selector: { entity: {} },
      },
      {
        name: "discharge",
        label: de ? "Entladeleistung (alternativ)" : "Discharge power (alternative)",
        selector: { entity: {} },
      },
      {
        name: "state_of_charge",
        label: de ? "Ladezustand (%)" : "State of charge (%)",
        selector: { entity: {} },
      },
      {
        name: "capacity_kwh",
        label: de ? "Kapazität (kWh)" : "Capacity (kWh)",
        selector: { number: { min: 0.1, max: 10000, step: 0.1, mode: "box" } },
      },
      {
        name: "invert_state",
        label: de ? "Vorzeichen umkehren" : "Invert signed power",
        selector: { boolean: {} },
      },
      {
        name: "color",
        label: de ? "Farbe (CSS / Hex)" : "Color (CSS / hex)",
        selector: { text: {} },
      },
      { name: "icon", label: de ? "Symbol" : "Icon", selector: { icon: {} } },
      {
        name: "display_zero_tolerance",
        label: de ? "Nulltoleranz (W)" : "Zero tolerance (W)",
        selector: { number: { min: 0, max: 1000, step: 1, mode: "box" } },
      },
    ];

const renderMode = (config: PowerFlowCardPlusConfig, hass: HomeAssistant, de: boolean, labels: ReturnType<typeof batteryLabels>, onConfig: UpdateConfig) => {
return html`
                <ha-form
                  .hass=${hass}
                  .data=${{ battery_mode: config.battery_mode ?? "separate" }}
                  .schema=${[
                    {
                      name: "battery_mode",
                      label: de ? "Darstellung" : "Display",
                      selector: {
                        select: {
                          options: [
                            { value: "separate", label: labels.separate },
                            { value: "combined", label: labels.combined },
                          ],
                        },
                      },
                    },
                  ]}
                  .computeLabel=${(field: { name: string; label?: string }) => field.label ?? field.name}
                  @value-changed=${(
                    event: ValueChangedEvent<{ battery_mode: "separate" | "combined" }>
                  ) => {
                    onConfig({ ...config, battery_mode: event.detail.value.battery_mode });
                  }}
                ></ha-form>
              `;
};

const renderBattery = (battery: FrankyBattery, index: number, batteries: FrankyBattery[], hass: HomeAssistant, de: boolean, labels: ReturnType<typeof batteryLabels>, setBatteries: (batteries: FrankyBattery[]) => void) => {

          const { entity, ...options } = battery;
          return html` <div class="franky-battery-editor-row">
            <div class="config-header">
              <strong>${labels.battery} ${index + 1}</strong>
              <button
                type="button"
                class="legacy-fields-alert-button"
                @click=${() => setBatteries(batteries.filter((_, position) => position !== index))}
              >
                ${labels.remove}
              </button>
            </div>
            <ha-form
              .hass=${hass}
              .schema=${batterySchema(de)}
              .computeLabel=${(field: { name: string; label?: string }) => field.label ?? field.name}
              .data=${{ ...options, power: typeof entity === "string" ? entity : undefined, charge: typeof entity === "object" ? entity.production : undefined, discharge: typeof entity === "object" ? entity.consumption : undefined }}
              @value-changed=${(
                event: ValueChangedEvent<
                  FrankyBattery & { power?: string; charge?: string; discharge?: string }
                >
              ) => {
                const { power, charge, discharge, ...next } = event.detail.value;
                const updated = {
                  ...next,
                  entity:
                    power ? power : (charge || discharge
                      ? { production: charge, consumption: discharge }
                      : undefined),
                };
                setBatteries(
                  batteries.map((value, position) => (position === index ? updated : value))
                );
              }}
            ></ha-form>
          </div>`;
};

export const renderMultiBatteryEditor = (config: PowerFlowCardPlusConfig, hass: HomeAssistant, onConfig: UpdateConfig) => {
  const batteries = config.entities.batteries ?? [];
  const language = hass.locale?.language;
  const de = language?.startsWith("de") ?? false;
  const labels = batteryLabels(language);
  const setBatteries = (next: FrankyBattery[]) => onConfig({ ...config, entities: { ...config.entities, batteries: next } });
  return html`
      <section class="franky-battery-editor">
        <h3>${de ? "Mehrere Batteriespeicher" : "Multiple batteries"}</h3>
        <p>${de ? "Sobald ein zusätzlicher Speicher konfiguriert ist, ersetzt die Liste die Einzelbatterie oben. Je Speicher entweder einen vorzeichenbehafteten Sensor oder separate Lade- und Entladesensoren wählen." : "Once a battery in this list has a power sensor, the list replaces the single battery above. Use one signed sensor or separate charge and discharge sensors per battery."}</p>
        ${batteries.length ? renderMode(config, hass, de, labels, onConfig) : nothing}
        ${batteries.map((battery, index) => renderBattery(battery, index, batteries, hass, de, labels, setBatteries))}
        ${batteries.length < 4 ? html`<button type="button" class="legacy-fields-alert-button" @click=${() => addBattery(config, setBatteries)}>${labels.add}</button>` : nothing}
      </section>
  `;
};
