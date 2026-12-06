import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { api, type Settings } from "../api";
import { providerInfo, type ProviderId } from "../../core/model/providers";
import { formatUsd } from "../../core/model/metered";
import { timeAgo } from "./ui";

/** Settings with a price the person entered: it no longer follows any catalogue. */
export function ownPrice(settings: Settings, model: string, price: { input: number; output: number }): Partial<Settings> {
  const from = { ...(settings.priceFrom ?? {}) };
  delete from[model];
  return { prices: { ...settings.prices, [model]: price }, priceFrom: from };
}

/**
 * Under a model's price: where it came from (a provider's catalogue, kept current; or entered by hand), and, for a
 * price entered by hand, what the catalogue lists now when that differs, with a button to use it.
 */
export function PriceSource({ settings, model, provider, saveSettings }: { settings: Settings; model: string; provider: ProviderId; saveSettings: (p: Partial<Settings>) => Promise<unknown> }) {
  const [published, setPublished] = useState<{ input: number; output: number } | undefined>();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    void api.publishedPrices(provider).then((p) => live && setPublished(p[model]), () => undefined);
    return () => {
      live = false;
    };
  }, [provider, model, settings.prices]);
  const price = settings.prices[model];
  const from = settings.priceFrom?.[model];
  const label = providerInfo(provider).label;
  const refresh = async () => {
    setBusy(true);
    try {
      await api.refreshPrices();
      await saveSettings({});
    } finally {
      setBusy(false);
    }
  };
  if (from)
    return (
      <div className="muted small price-source">
        From {providerInfo(from.provider as ProviderId).label}'s price list, updated {timeAgo(from.at)}; kept current automatically.{" "}
        <button className="link small" disabled={busy} onClick={() => void refresh()}>
          <RefreshCw size={11} /> Check now
        </button>
      </div>
    );
  if (price && published && (published.input !== price.input || published.output !== price.output))
    return (
      <div className="small price-source warn">
        Entered by hand. {label} now lists {formatUsd(published.input)} in / {formatUsd(published.output)} out.{" "}
        <button
          className="link small"
          onClick={() => void saveSettings({ prices: { ...settings.prices, [model]: published }, priceFrom: { ...(settings.priceFrom ?? {}), [model]: { provider, at: Date.now() } } })}
        >
          Use {label}'s price
        </button>
      </div>
    );
  return price ? <div className="muted small price-source">Entered by hand: Mack keeps it as it is.</div> : null;
}
