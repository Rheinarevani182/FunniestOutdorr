import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles/style.css";
import "./styles/admin-typography.css";
import "./styles/admin-filters.css";
import "./styles/admin-responsive.css";
import "./styles/admin-simple.css";
import "./styles/admin-polish.css";
import "./styles/site-footer.css";

createRoot(document.getElementById("root")).render(<App />);