import "./lib/hosted"; // first: trims the model list for the online demo
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./i18n";
import App from "./App";
import { LearningProvider } from "./lib/learning";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LearningProvider>
      <App />
    </LearningProvider>
  </StrictMode>
);
