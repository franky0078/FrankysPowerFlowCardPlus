import { FlowLayoutController } from "@flixlix-cards/shared/components/flows/measure";
import {
  computeCardState,
  type CardState,
  powerReadings,
  visibilityConditions,
  watchedEntities,
  wattsReader,
} from "@flixlix-cards/shared/card-state";
import { flowCard, flowCardGridOptions } from "@flixlix-cards/shared/components/flow-card";
import { styles } from "@flixlix-cards/shared/style";
import {
  type LovelaceGridOptions,
  type FrankyBattery,
  type PowerFlowCardPlusConfig,
} from "@flixlix-cards/shared/types";
import { applyCardState, stopFlowDots } from "@flixlix-cards/shared/utils/apply-card-state";
import {
  assertRenderableFlowCardConfig,
  clickableEntitiesWithDefault,
  displayZeroLinesWithDefaults,
} from "@flixlix-cards/shared/utils/flow-card-config";
import { EntityActions } from "@flixlix-cards/shared/utils/entity-actions";
import { defaultValues, getDefaultConfig } from "@flixlix-cards/shared/utils/get-default-config";
import { registerCustomCard } from "@flixlix-cards/shared/utils/register-custom-card";
import { cardShouldUpdate } from "@flixlix-cards/shared/utils/relevant-change";
import { SecondaryTemplates } from "@flixlix-cards/shared/utils/secondary-templates";
import { ServerConditionsController } from "@flixlix-cards/shared/utils/server-conditions";
import { coerceNumber } from "@flixlix-cards/shared/utils/utils";
import { WidthController } from "@flixlix-cards/shared/utils/width-controller";
import { type HomeAssistant, type LovelaceCardEditor } from "custom-card-helpers";
import { LitElement, nothing, type PropertyValues, type TemplateResult } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { version } from "../package.json";
import { PowerFlowCardPlusEditor } from "./ui-editor/ui-editor";
import {
  batteryIconForSoc,
  batteryLabels,
  batteryPowerEntities,
  configuredBatteries,
  readBattery,
  summarizeBatteries,
  type BatteryReading,
} from "./franky-batteries";
import { batteryDetails, frankyBatteryStyles, stateOfChargeText } from "./franky-battery-details";

registerCustomCard({
  type: "frankys-power-flow-card-plus",
  name: "Frankys Power Flow Card Plus",
  description: "Power Flow Card Plus with up to four independent battery systems.",
  documentationURL: "https://github.com/franky0078/FrankysPowerFlowCardPlus",
  version: version,
});

const isPageHidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";

@customElement("frankys-power-flow-card-plus")
export class PowerFlowCardPlus extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @state() private _config!: PowerFlowCardPlusConfig;
  private readonly _width = new WidthController(this, "#power-flow-card-plus");
  private readonly _batteryWidth = new WidthController(this, ".franky-battery-details");
  @state() private _pageHidden = isPageHidden();
  private _cardState?: CardState;
  private _batteries: FrankyBattery[] = [];
  private _batteryReadings: BatteryReading[] = [];
  private _appliedCardState?: CardState;
  private readonly _actions = new EntityActions(this, () => ({
    hass: this.hass,
    clickableEntities: this._config.clickable_entities,
  }));
  private readonly _flowLayout = new FlowLayoutController(this, "power-flow-card-plus");
  private readonly _conditions = new ServerConditionsController(this, () => ({
    hass: this.hass,
    conditions: this._config ? visibilityConditions(this._config) : [],
  }));
  private readonly _templates = new SecondaryTemplates(this, () => ({
    hass: this.hass,
    config: this._config,
  }));
  private _handleVisibilityChange = () => {
    this._pageHidden = isPageHidden();
  };

  setConfig(config: PowerFlowCardPlusConfig): void {
    const batteries = configuredBatteries(config.entities?.batteries);
    const first = batteries[0];
    const primaryEntity = first ? batteryPowerEntities(first)[0] : undefined;
    const aggregateConfig: PowerFlowCardPlusConfig = primaryEntity
      ? {
          ...config,
          entities: {
            ...config.entities,
            battery: {
              entity: primaryEntity,
              display_zero: true,
              display_state: "two_way",
              tap_action: { action: "none" },
              hold_action: { action: "none" },
              double_tap_action: { action: "none" },
            },
          },
        }
      : config;
    assertRenderableFlowCardConfig(aggregateConfig);
    this._batteries = batteries;
    this._config = {
      ...aggregateConfig,
      min_flow_rate: coerceNumber(config.min_flow_rate, defaultValues.minFlowRate),
      max_flow_rate: coerceNumber(config.max_flow_rate, defaultValues.maxFlowRate),
      base_decimals: coerceNumber(config.base_decimals, defaultValues.baseDecimals),
      kilo_decimals: coerceNumber(config.kilo_decimals, defaultValues.kiloDecimals),
      kilo_threshold: coerceNumber(config.kilo_threshold, defaultValues.kiloThreshold),
      max_expected_power: coerceNumber(config.max_expected_power, defaultValues.maxExpectedPower),
      min_expected_power: coerceNumber(config.min_expected_power, defaultValues.minExpectedPower),
      display_zero_lines: displayZeroLinesWithDefaults(config.display_zero_lines),
      clickable_entities: clickableEntitiesWithDefault(config.clickable_entities),
    };
  }

  public connectedCallback() {
    super.connectedCallback();
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this._handleVisibilityChange);
    }
    if (this._appliedCardState?.status === "ready") {
      applyCardState(this, this._appliedCardState);
    }
  }

  public disconnectedCallback() {
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this._handleVisibilityChange);
    }
    if (this.shadowRoot) {
      stopFlowDots(this.shadowRoot);
    }
    super.disconnectedCallback();
  }

  public static getConfigElement(): LovelaceCardEditor {
    return new PowerFlowCardPlusEditor();
  }

  public static getStubConfig(hass: HomeAssistant): Promise<object> {
    return getDefaultConfig(hass, "power");
  }

  public getCardSize(): Promise<number> | number {
    return this._batteries.length > 0 && this._config?.battery_mode !== "combined" ? 4 : 3;
  }

  public getGridOptions(): LovelaceGridOptions {
    return flowCardGridOptions();
  }

  protected shouldUpdate(changedProps: PropertyValues<this>): boolean {
    return cardShouldUpdate(
      changedProps,
      this.hass,
      this._config
        ? [
            ...watchedEntities(this._config),
            ...this._batteries.flatMap((battery) => [
              ...batteryPowerEntities(battery),
              ...(battery.state_of_charge ? [battery.state_of_charge] : []),
            ]),
          ]
        : []
    );
  }

  protected willUpdate(changedProps: PropertyValues): void {
    super.willUpdate(changedProps);
    if (!this._config || !this.hass) {
      return;
    }
    this._conditions.sync();
    const language = this.hass.locale?.language;
    const readNumber = (entity: string) => {
      const value = this.hass.states[entity]?.state;
      if (value === undefined || value.trim() === "") {
        return null;
      }
      const number = Number(value);
      return Number.isFinite(number) ? number : null;
    };
    const readWatts = wattsReader(this.hass);
    this._batteryReadings = this._batteries.map((battery) =>
      readBattery(
        battery,
        (entity) => (readNumber(entity) === null ? null : readWatts(entity)),
        readNumber
      )
    );
    const readings = powerReadings(this.hass, this._config);
    const summary = summarizeBatteries(this._batteryReadings);
    const hasBatteries = this._batteryReadings.length > 0;
    this._cardState = computeCardState({
      config: this._config,
      hass: this.hass,
      readings: hasBatteries
        ? {
            ...readings,
            battery: { kind: "split", into: summary.netCharge, outOf: summary.netDischarge },
          }
        : readings,
      templates: this._templates.templates(this._config),
      conditionContext: this._conditions.context,
      width: this._width.width,
      pageHidden: this._pageHidden,
    });
    if (hasBatteries && this._cardState.status === "ready") {
      const labels = batteryLabels(language);
      const battery = this._cardState.nodes.battery;
      battery.name = summary.completePower ? labels.total : `${labels.total} · ${labels.partial}`;
      battery.icon = batteryIconForSoc(summary.soc);
      battery.state_of_charge.state = summary.soc;
      battery.display.stateOfCharge = stateOfChargeText(summary.soc, language);
      if (!summary.anyPower) {
        battery.display.toBattery = "—";
        battery.display.fromBattery = "—";
      }
    }
  }

  protected render(): TemplateResult | typeof nothing {
    const cardState = this._cardState;
    if (!this._config || !this.hass || cardState?.status !== "ready") {
      return nothing;
    }
    return flowCard(
      this._actions,
      this._config,
      cardState,
      this.hass,
      "power-flow-card-plus",
      this._flowLayout.layout,
      batteryDetails(
        this._batteryReadings,
        this._config,
        this._actions,
        this.hass.locale?.language,
        cardState.animate,
        this._flowLayout.layout,
        this._batteryWidth.width > 0 ? this.shadowRoot : null
      )
    );
  }

  protected updated(changedProps: PropertyValues): void {
    super.updated(changedProps);
    if (!this._config || !this.hass) {
      return;
    }
    const cardState = this._cardState;
    if (cardState?.status === "ready" && cardState !== this._appliedCardState) {
      applyCardState(this, cardState);
      this._appliedCardState = cardState;
    }
  }

  static styles = [styles, frankyBatteryStyles];
}
