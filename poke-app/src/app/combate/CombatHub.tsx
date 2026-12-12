"use client";
import { useState } from "react";
import BattleSetup from "./BattleSetup";
import PvpLobby from "./PvpLobby";

export default function CombatHub({ playerName, initialTeam, initialTab }: { playerName: string; initialTeam: string; initialTab: "ai" | "pvp" }) {
  const [tab, setTab] = useState<"ai" | "pvp">(initialTab);
  return (
    <>
      <div className="tabbar">
        <button type="button" className={tab === "pvp" ? "active" : ""} onClick={() => setTab("pvp")}>Contra miembros</button>
        <button type="button" className={tab === "ai" ? "active" : ""} onClick={() => setTab("ai")}>Contra la IA</button>
      </div>
      {tab === "ai" ? <BattleSetup playerName={playerName} initialTeam={initialTeam} /> : <PvpLobby />}
    </>
  );
}
