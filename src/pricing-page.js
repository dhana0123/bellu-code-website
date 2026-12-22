import "./changelog.js"; // shared header, theme, menu, footer year and reveal
import { renderPricing } from "./pricing.js";

renderPricing(document.querySelector("#price-grid"));
