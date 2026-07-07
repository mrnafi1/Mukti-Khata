import React from "react";
import ReactDOM from "react-dom/client";
import AuthGate from "./AuthGate.jsx";
import MuktiKhataApp from "./MuktiKhata.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthGate>
      <MuktiKhataApp />
    </AuthGate>
  </React.StrictMode>
);
