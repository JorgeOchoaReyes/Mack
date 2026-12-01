import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";
import { applyTheme, savedTheme } from "./theme";

// Before the first paint, so a light theme does not flash dark (or the other way round).
applyTheme(savedTheme());

createRoot(document.getElementById("root")!).render(<App />);
