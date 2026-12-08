import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useApp } from "../store";
import { watchResident, attentionCount, Watch } from "../lib/watch";
import Icon from "./Icon";

/** Floating button on the resident's pages: opens Kumarn and shows how many things need attention. */
export default function KumarnButton() {
  const { lang } = useApp();
  const loc = useLocation();
  const [watch, setWatch] = useState<Watch | null>(null);

  useEffect(() => {
    let alive = true;
    const refresh = () => watchResident(lang).then((w) => { if (alive) setWatch(w); }).catch(() => {});
    refresh();
    const id = setInterval(refresh, 30_000);
    return () => { alive = false; clearInterval(id); };
  }, [lang, loc.pathname]); // re-check after every page change (e.g. a dose was just marked taken)

  const n = attentionCount(watch);
  const top = watch?.notices.find((x) => x.level === "urgent" || x.level === "check");
  return (
    <Link to="/kumarn" className={`kumarn-fab${n ? " alert" : ""}`} aria-label={lang === "th" ? "คุยกับกุมาร" : "Talk to Kumarn"} title={top?.text}>
      <Icon name="kumarn" size={30} />
      <span className="kf-label">{lang === "th" ? "กุมาร" : "Kumarn"}</span>
      {n > 0 && <span className="kf-badge">{n}</span>}
    </Link>
  );
}
