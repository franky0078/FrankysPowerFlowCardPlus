import { flowRate, zeroLine } from "@flixlix-cards/shared/card-state";
import { flowDot } from "@flixlix-cards/shared/components/flow-dot";
import {
  batteryBranchLine,
  type FlowLayout,
  flowScale,
} from "@flixlix-cards/shared/components/flows/geometry";
import { type CardMainContext, type PowerFlowCardPlusConfig } from "@flixlix-cards/shared/types";
import { css, html, nothing } from "lit";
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

const BRANCH_HEIGHT = 56;

const branch = ({
  id,
  path,
  value,
  idleColor,
  charging,
  animate,
  config,
  total,
  scale,
  width,
}: {
  id: string;
  path: string;
  value: number | null;
  idleColor: string;
  charging: boolean;
  animate: boolean;
  config: PowerFlowCardPlusConfig;
  total: number;
  scale: number;
  width: number;
}) => {
  const power = value ?? 0;
  const active = power > 0;
  const { visible, lineClass } = zeroLine(config, power, true);
  if (!visible) {
    return nothing;
  }
  const direction = charging ? "battery-solar" : "battery-home";
  const fade = lineClass.includes("transparency");
  const style = [
    active ? "" : `stroke: ${idleColor}`,
    fade ? `--transparency: ${config.display_zero_lines?.transparency ?? 50}` : "",
  ].join("; ");
  return html`
    <svg
      class="franky-battery-flow-line"
      viewBox=${`0 0 ${width} ${BRANCH_HEIGHT}`}
      preserveAspectRatio="none"
    >
      <path
        id=${id}
        class=${`franky-battery-branch-line ${direction} ${lineClass}`}
        d=${path}
        style=${style}
        vector-effect="non-scaling-stroke"
      ></path>
    </svg>
    ${
      active && animate
        ? flowDot({
            path: id,
            className: `${direction} franky-battery-flow-dot`,
            hostClass: "franky-battery-dot",
            durationSeconds: flowRate(config, power, total),
            radius: scale,
            reverse: !charging,
          })
        : nothing
    }
  `;
};

const footerCoordinates = (layout: FlowLayout | undefined, root: ShadowRoot | null) => {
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
  layout: FlowLayout | undefined,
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
  const scale = layout ? flowScale(layout) : 1;
  const totalPower = batteries.reduce(
    (sum, battery) => sum + (battery.charge ?? 0) + (battery.discharge ?? 0),
    0
  );
  const pitch = (layout?.battery?.r ?? 40) * 3;
  const rowWidth = Math.min(width, batteries.length * pitch);
  const rowLeft = Math.min(Math.max(0, start - rowWidth / 2), width - rowWidth);
  const rowStyle = `--franky-battery-count: ${batteries.length}; width: ${(rowWidth / width) * 100}%; margin-left: ${(rowLeft / width) * 100}%`;
  return html`
    <section class="franky-battery-details" aria-label=${labels.battery}>
      <div class="franky-battery-branches" aria-hidden="true">
        ${batteries.map((battery, index) => {
          const end = rowLeft + (rowWidth * (index + 0.5)) / batteries.length;
          const portSpacing = Math.min(10, (layout?.battery?.r ?? 40) / batteries.length);
          const port = start + (index - (batteries.length - 1) / 2) * portSpacing;
          const charging = (battery.charge ?? 0) > 0;
          const discharging = (battery.discharge ?? 0) > 0;
          const both = charging && discharging;
          const draw = (isCharge: boolean, offset: number) =>
            branch({
              id: `franky-battery-${index}-${isCharge ? "charge" : "discharge"}`,
              path: batteryBranchLine(
                { x: port + offset, y: -8 },
                { x: end + offset, y: BRANCH_HEIGHT },
                scale
              ).d,
              value: isCharge ? battery.charge : battery.discharge,
              idleColor: battery.config.color ?? chargeColor,
              charging: isCharge,
              animate,
              config,
              total: totalPower,
              scale,
              width,
            });
          return html`
            ${charging || !discharging ? draw(true, both ? -2 : 0) : nothing}
            ${discharging ? draw(false, both ? 2 : 0) : nothing}
          `;
        })}
      </div>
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
    position: relative;
    width: 100%;
    height: 56px;
    pointer-events: none;
  }
  .franky-battery-flow-line {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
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
    .franky-battery-dot,
    .franky-battery-flow-dot {
      display: none;
    }
  }
`;
