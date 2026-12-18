import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";
import { initTooltips } from "./tooltip.js";
initTooltips();
createRoot(document.getElementById("root")).render(<App />);
