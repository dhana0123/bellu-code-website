import "./changelog.js"; // shared header, theme, menu, footer year and reveal
import { renderIntelPlans, renderIntelTable } from "./intel-plans.js";

renderIntelPlans(document.querySelector("#intel-plans"));
renderIntelTable(document.querySelector("#intel-table"));
import "./intel-hero.js";
