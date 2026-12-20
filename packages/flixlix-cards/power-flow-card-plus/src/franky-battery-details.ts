import { type CardMainContext, type PowerFlowCardPlusConfig } from "@flixlix-cards/shared/types";
import { css, html, nothing, svg } from "lit";
import {
  batteryIconForSoc,
  batteryLabels,
  batteryPowerEntities,
  type BatteryReading,
  summarizeBatteries,
} from "./franky-batteries";

const chargeColor = "var(--energy-battery-in-color, #d35e99)";
const dischargeColor = "var(--energy-battery-out-color, #35a89b)";

const numberText = (value: number, language: string | undefined, decimals: number) =>
  new Intl.NumberFormat(language, { maximumFractionDigits: decimals }).format(value);

export const stateOfChargeText = (soc: number | null, language: string | undefined) =>
  soc === null ? "—" : `${numberText(soc, language, 0)} %`;

const powerText = (value: number | null, language: string | undefined) =>
  value === null
    ? "—"
    : value >= 1000
      ? `${numberText(value / 1000, language, 2)} kW`
      : `${numberText(value, language, 0)} W`;

const energyText = (value: number, language: string | undefined) =>
  `${numberText(value, language, 2)} kWh`;

// Match the main flow geometry: straight legs, horizontal runs and cubic elbow turns.
const branchPath = (start: number, end: number, offset = 0, reverse = false) => {
  const x = start + offset;
  const target = end + offset;
  const direction = Math.sign(target - x);
  const radius = Math.min(12, Math.abs(target - x) / 2);
  const bend = 12;
  const first = x + direction * radius;
  const last = target - direction * radius;
  const pull = (direction * radius) / 3;
  return reverse
    ? `M ${target} 36 V ${bend + radius} C ${target} ${bend} ${target - pull} ${bend} ${last} ${bend} H ${first} C ${x + pull} ${bend} ${x} ${bend} ${x} ${bend - radius} V -8`
    : `M ${x} -8 V ${bend - radius} C ${x} ${bend} ${x + pull} ${bend} ${first} ${bend} H ${last} C ${target - pull} ${bend} ${target} ${bend} ${target} ${bend + radius} V 36`;
};

const branch = (
  path: string,
  value: number | null,
  color: string,
  animate: boolean,
  zeroLines: PowerFlowCardPlusConfig["display_zero_lines"]
) => {
  const active = (value ?? 0) > 0;
  const mode = zeroLines?.mode;
  if (!active && mode === "hide") {
    return nothing;
  }
  const grey = !active && (mode === "grey_out" || mode === "custom");
  const fade =
    !active &&
    (mode === "transparency" || mode === "custom") &&
    (zeroLines?.transparency ?? 50) > 0;
  return svg`
    <path
      class=${`franky-battery-branch-line${grey ? " grey" : ""}${fade ? " transparency" : ""}`}
      d=${path}
      style=${`stroke: ${color}${fade ? `; --transparency: ${zeroLines?.transparency ?? 50}` : ""}`}
      vector-effect="non-scaling-stroke"
    ></path>
    ${
      active && animate
        ? svg`
      <circle class="franky-battery-dot" r="3.5" fill=${color}>
        <animateMotion path=${path} dur=${`${Math.max(0.75, Math.min(6, 6 - (value ?? 0) / 500))}s`} repeatCount="indefinite"></animateMotion>
      </circle>`
        : nothing
    }
  `;
};

type BatteryHubLayout = { width: number; battery?: { cx: number; r?: number } };

const footerCoordinates = (layout: BatteryHubLayout | undefined, root: ShadowRoot | null) => {
  const width = Math.max(1, layout?.width ?? 320);
  const start = layout?.battery?.cx ?? width / 2;
  const content = root?.querySelector<HTMLElement>(".card-content");
  const footer = root?.querySelector<HTMLElement>(".franky-battery-details");
  if (!content || !footer || !layout?.battery) {
    return { width, start };
  }
  const footerBox = footer.getBoundingClientRect();
  const contentBox = content.getBoundingClientRect();
  return {
    width: Math.max(1, footerBox.width),
    start: contentBox.left + start - footerBox.left,
  };
};

export const batteryDetails = (
  batteries: readonly BatteryReading[],
  config: PowerFlowCardPlusConfig,
  actions: CardMainContext,
  language: string | undefined,
  animate: boolean,
  layout: BatteryHubLayout | undefined,
  root: ShadowRoot | null
) => {
  if (batteries.length === 0) {
    return nothing;
  }
  const labels = batteryLabels(language);
  const total = summarizeBatteries(batteries);
  if (config.battery_mode === "combined") {
    return total.stored === null || total.capacity === null
      ? nothing
      : html`
          <div class="franky-battery-total">
            ${labels.stored}: ${energyText(total.stored, language)} /
            ${energyText(total.capacity, language)}
          </div>
        `;
  }
  const { width, start } = footerCoordinates(layout, root);
  const pitch = (layout?.battery?.r ?? 40) * 3;
  const rowWidth = Math.min(width, batteries.length * pitch);
  const rowLeft = Math.min(Math.max(0, start - rowWidth / 2), width - rowWidth);
  const rowStyle = `--franky-battery-count: ${batteries.length}; width: ${(rowWidth / width) * 100}%; margin-left: ${(rowLeft / width) * 100}%`;
  return html`
    <section class="franky-battery-details" aria-label=${labels.battery}>
      <svg
        class="franky-battery-branches"
        viewBox=${`0 0 ${width} 36`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        ${batteries.map((battery, index) => {
          const end = rowLeft + (rowWidth * (index + 0.5)) / batteries.length;
          const portSpacing = Math.min(10, (layout?.battery?.r ?? 40) / batteries.length);
          const port = start + (index - (batteries.length - 1) / 2) * portSpacing;
          const charging = (battery.charge ?? 0) > 0;
          const discharging = (battery.discharge ?? 0) > 0;
          const both = charging && discharging;
          return svg`
            ${charging || !discharging ? branch(branchPath(port, end, both ? -2 : 0), battery.charge, battery.config.color ?? chargeColor, animate, config.display_zero_lines) : nothing}
            ${discharging ? branch(branchPath(port, end, both ? 2 : 0, true), battery.discharge, battery.config.color ?? dischargeColor, animate, config.display_zero_lines) : nothing}
          `;
        })}
      </svg>
      <div class="franky-battery-row" style=${rowStyle}>
        ${batteries.map((battery, index) => {
          const name = battery.config.name ?? `${labels.battery} ${index + 1}`;
          const target = battery.config.state_of_charge ?? batteryPowerEntities(battery.config)[0];
          const color =
            battery.config.color ??
            ((battery.charge ?? 0) > 0
              ? chargeColor
              : (battery.discharge ?? 0) > 0
                ? dischargeColor
                : "var(--divider-color)");
          return html`
            <div class="franky-battery-node">
              <button
                type="button"
                class="franky-battery-circle"
                style=${`--franky-battery-color: ${color}`}
                aria-label=${name}
                ?disabled=${!config.clickable_entities || !target}
                @click=${(event: MouseEvent) => actions.onEntityClick(event, undefined, target)}
              >
                <span class="franky-battery-soc">${stateOfChargeText(battery.soc, language)}</span>
                <ha-icon .icon=${battery.config.icon ?? batteryIconForSoc(battery.soc)}></ha-icon>
                <span class="franky-battery-charge" title=${labels.charge}
                  >↓ ${powerText(battery.charge, language)}</span
                >
                <span class="franky-battery-discharge" title=${labels.discharge}
                  >↑ ${powerText(battery.discharge, language)}</span
                >
              </button>
              <span class="franky-battery-name">${name}</span>
              ${battery.capacity !== null ? html`<span class="franky-battery-capacity">${battery.stored === null ? "—" : energyText(battery.stored, language)} / ${energyText(battery.capacity, language)}</span>` : nothing}
            </div>
          `;
        })}
      </div>
    </section>
  `;
};

export const frankyBatteryStyles = css`
  .franky-battery-details {
    padding: 0 0 12px;
  }
  .franky-battery-branches {
    display: block;
    width: 100%;
    height: 36px;
    overflow: visible;
  }
  .franky-battery-row {
    display: grid;
    grid-template-columns: repeat(var(--franky-battery-count), minmax(0, 1fr));
  }
  .franky-battery-node {
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    text-align: center;
  }
  .franky-battery-circle {
    width: min(94px, 94%);
    aspect-ratio: 1;
    border: 2px solid var(--franky-battery-color);
    border-radius: 50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    padding: 3px;
    font: inherit;
    color: var(--primary-text-color);
    background: transparent;
    cursor: pointer;
    gap: 0;
  }
  .franky-battery-circle:disabled {
    cursor: default;
    opacity: 1;
  }
  .franky-battery-circle ha-icon {
    --mdc-icon-size: 17px;
  }
  .franky-battery-soc {
    font-size: 13px;
    font-weight: 600;
  }
  .franky-battery-charge,
  .franky-battery-discharge {
    font-size: 11px;
    line-height: 1.15;
    white-space: nowrap;
  }
  .franky-battery-charge {
    color: var(--energy-battery-in-color, #d35e99);
  }
  .franky-battery-discharge {
    color: var(--energy-battery-out-color, #35a89b);
  }
  .franky-battery-name {
    font-size: 12px;
    overflow-wrap: anywhere;
  }
  .franky-battery-capacity,
  .franky-battery-total {
    font-size: 11px;
    color: var(--secondary-text-color);
    text-align: center;
    overflow-wrap: anywhere;
  }
  .franky-battery-total {
    padding: 0 12px 12px;
  }
  @media (prefers-reduced-motion: reduce) {
    .franky-battery-dot {
      display: none;
    }
  }
`;
