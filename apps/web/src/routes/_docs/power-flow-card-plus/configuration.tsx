import { createFileRoute } from "@tanstack/react-router";

import { ConfigurationPage } from "@/components/docs/card-docs-content";

export const Route = createFileRoute("/_docs/power-flow-card-plus/configuration")({
  component: () => (
    <>
      <p>
        Franky&apos;s fork supports up to four independent batteries. See the{" "}
        <a href="https://github.com/franky0078/FrankysPowerFlowCardPlus#two-growatt-compatible-battery-systems">
          multi-battery configuration
        </a>
        .
      </p>
      <ConfigurationPage cardKey="power" />
    </>
  ),
});
