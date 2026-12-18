import React from "react";
import logoUrl from "../assets/logo.png";

export default function Splash() {
  return (
    <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#fff" }}>
      <img src={logoUrl} alt="7 FRAMES Structural Consultants" className="vmtm-fade"
           style={{ width: "min(560px, 70vw)", height: "auto" }} />
    </div>
  );
}
