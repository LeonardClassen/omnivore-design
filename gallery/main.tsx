import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../fonts/fonts.css";
import "../tokens.css";
import "../components.css";
import "../diagram.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
