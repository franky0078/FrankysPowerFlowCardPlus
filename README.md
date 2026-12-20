# Frankys Power Flow Card Plus

This fork of [Power Flow Card Plus by flixlix](https://github.com/flixlix/flixlix-cards) adds independent live battery storage nodes. The upstream MIT license and attribution remain in place.

## Install

[![Open in Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=franky0078&repository=FrankysPowerFlowCardPlus&category=plugin)

Once the first regular Franky release is published, open **Settings > Marketplace > Add from link** (Home Assistant 2026.11 or newer), enter `https://github.com/franky0078/FrankysPowerFlowCardPlus`, select **Dashboard** if prompted, install the card and refresh the browser. On Home Assistant 2026.10 and older, add the same URL as a custom Dashboard repository in HACS. The Marketplace requires the compiled JavaScript release asset; source code or a CI artifact alone is not installable.

For manual installation, place the released `frankys-power-flow-card-plus.js` in `config/www` and add it as a JavaScript module at `/local/frankys-power-flow-card-plus.js`.

Use `type: custom:frankys-power-flow-card-plus`. This name is distinct from the original's custom element, so the two cards can be used in the same dashboard.

## Two Growatt-compatible battery systems

Replace the example sensor IDs with actual Home Assistant entities. Power sensors report W or kW, SOC sensors report percent.

```yaml
type: custom:frankys-power-flow-card-plus
battery_mode: separate
entities:
  grid:
    entity: sensor.grid_power
  solar:
    entity: sensor.solar_power
  batteries:
    - name: Balkon
      entity:
        production: sensor.balcony_charging_power
        consumption: sensor.balcony_discharging_power
      state_of_charge: sensor.balcony_soc
      capacity_kwh: 6
      color: "#53a7cc"
    - name: Garage
      entity:
        production: sensor.garage_charging_power
        consumption: sensor.garage_discharging_power
      state_of_charge: sensor.garage_soc
      capacity_kwh: 4
      color: "#a77be6"
```

- **separate** (default): the main battery circle is a shared net-flow hub; each configured battery has its own connected circle, charge/discharge watts, SOC and optional stored/rated kWh. Moving dots follow observed branch directions.
- **combined**: only the shared battery hub is shown, with aggregate SOC and stored/rated kWh when available.
- `entities.batteries` supports one to four independent systems. Once any list entry has a power sensor, the list replaces the legacy `entities.battery`; without it, existing single-battery configurations are unchanged apart from the card type.
- Signed power: positive means discharge and negative means charge. Use `invert_state: true` for the reverse convention.
- Split power: `production` is charging and `consumption` is discharging, matching the upstream live-power parser. Both values should be nonnegative and may be configured independently.
- Optional per-node `name`, `icon`, `color` (CSS color), `capacity_kwh`, `display_zero_tolerance` and `state_of_charge`.
- The aggregate SOC uses capacity weighting if every capacity is configured; otherwise it is the arithmetic mean. It is not shown when any SOC is missing. Stored energy is calculated from nominal capacity × SOC, not measured directly.
- A missing sensor is shown as a dash; the common flow uses the available readings and is labelled partial. The card cannot infer actual battery-to-battery, grid-to-battery or solar-to-battery source attribution from battery power sensors alone; the shared net-flow model cancels overlapping charge and discharge, without changing the net home balance.
- The editor's Battery page supports adding, editing and removing the list. When first adding a multi-battery config, the old single-battery sensors are copied into the list.

See [upstream maintenance](docs/franky-upstream-sync.md) for syncing changes.
The original project's documentation follows below.

---

## Flixlix Cards (upstream)

[![open bugs](https://img.shields.io/github/issues/flixlix/flixlix-cards/bug?label=open%20bugs&style=flat-square)](https://github.com/flixlix/flixlix-cards/issues?q=is%3Aissue+state%3Aopen+label%3Abug)

This is a monorepo for all my Home Assistant cards, including their source code, release management, and documentation.

> [!TIP]
> **Canonical documentation: [cards.flixlix.com](https://cards.flixlix.com).** Installation, the full configuration reference, copy-paste examples and a live playground for every card. The per-card GitHub repos are distribution copies; this repository and the docs site are the source.

## Cards

- **[Power Flow Card Plus](https://cards.flixlix.com/power-flow-card-plus)** — live solar, battery and grid power on a Lovelace dashboard. [README](packages/flixlix-cards/power-flow-card-plus/README.md)
- **[Home Flow Card](https://cards.flixlix.com/home-flow-card)** — the same live power as an isometric house. [README](packages/flixlix-cards/home-flow-card/README.md)
- **[Energy Flow Card Plus](https://cards.flixlix.com/energy-flow-card-plus)** — solar, battery and grid energy over a day, week or year. [README](packages/flixlix-cards/energy-flow-card-plus/README.md)
- **[Energy Breakdown Card](https://cards.flixlix.com/energy-breakdown-card)** — a donut or bar of where that energy went. [README](packages/flixlix-cards/energy-breakdown-card/README.md)
- **[Energy Period Selector Plus](https://cards.flixlix.com/energy-period-selector-plus)** — a custom energy date picker for those cards. [README](packages/flixlix-cards/energy-period-selector-plus/README.md)
- **[Sortable List Card](https://cards.flixlix.com/sortable-list-card)** — a drag-to-reorder list, including a HEMS load-priority list. [README](packages/flixlix-cards/sortable-list-card/README.md)

Guides on the docs site: [solar and battery power flow](https://cards.flixlix.com/guides/solar-battery-power-flow), [which card to use](https://cards.flixlix.com/guides), [vs the original Power Flow Card](https://cards.flixlix.com/guides/power-flow-card-plus-vs-power-flow-card), [vs Sunsynk](https://cards.flixlix.com/guides/power-flow-card-plus-vs-sunsynk), [vs Tesla Style](https://cards.flixlix.com/guides/power-flow-card-plus-vs-tesla-style), [Energy Distribution alternative](https://cards.flixlix.com/guides/energy-distribution-card-alternative).

### Home Flow Card

Your own little isometric home, with your live power flowing through it. [Try it live in the playground](https://cards.flixlix.com/home-flow-card/playground), no install needed.

<img width="498" alt="Home Flow Card through a day: a sunny afternoon charging the battery, an evening on the battery, and a grid outage with the generator taking over" src="https://raw.githubusercontent.com/flixlix/flixlix-cards/main/packages/flixlix-cards/home-flow-card/assets/home-flow-card.gif">

<p>
  <img width="320" alt="Solar charging the battery and exporting, then a cloud, then an evening on the battery" src="https://raw.githubusercontent.com/flixlix/flixlix-cards/main/packages/flixlix-cards/home-flow-card/assets/examples/solar-battery.gif">
  <img width="320" alt="A car charging from solar, unplugged and faded, then plugged in again" src="https://raw.githubusercontent.com/flixlix/flixlix-cards/main/packages/flixlix-cards/home-flow-card/assets/examples/car.gif">
</p>

### Power Flow Card Plus, Energy Flow Card Plus and Energy Breakdown Card

![demo_power_flow_card_plus](https://user-images.githubusercontent.com/61006057/227771568-78497ecc-e863-46f2-b29e-e15c7c20a154.gif)
![demo_energy_flow_card_plus](https://github.com/flixlix/energy-flow-card-plus/assets/61006057/d3650e8a-1c82-4993-9951-18c04fbdf4d6)
![demo_breakdown_card](https://github.com/user-attachments/assets/c8fe8f63-9680-4507-bccd-8e792322c165)

## Issues and Feature Requests

Have feedback, feature ideas, or encountered a problem? We encourage you to open an issue in this repository.
When submitting, simply select the relevant card so I can assist you more efficiently.
[Open an issue](https://github.com/flixlix/flixlix-cards/issues/new/choose)

## Contributing

Contributions are welcome! Check out the [CONTRIBUTING.md](CONTRIBUTING.md) file for more information, or read the [How to contribute](https://cards.flixlix.com/contributing) guide on the docs site.

## License

This project is released under the [MIT License](LICENSE). You are free to use, fork, modify, and redistribute the cards, including through HACS.
