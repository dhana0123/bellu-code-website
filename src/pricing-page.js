import "./changelog.js"; // shared header, theme, menu, footer year and reveal
import { renderPricing } from "./pricing.js";
import { renderIntelPlans, renderIntelTable } from "./intel-plans.js";

renderPricing(document.querySelector("#price-grid"));
renderIntelPlans(document.querySelector("#intel-plans"));
renderIntelTable(document.querySelector("#intel-table"));
