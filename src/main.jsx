import { createRoot } from "react-dom/client";
import Root from "./Root.jsx";
import "./styles.css";
import { initTooltips } from "./tooltip.js";
initTooltips();
createRoot(document.getElementById("root")).render(<Root />);
