"use client";
import { useState } from "react";
import BattleSetup from "./BattleSetup";
import PvpLobby from "./PvpLobby";
import TeamsZone from "./TeamsZone";

type Tab = "ai" | "pvp" | "teams";
export default function CombatHub({ playerName, initialTeam, initialTab }: { playerName: string; initialTeam: string; initialTab: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [team, setTeam] = useState(initialTeam);
  return (
    <>
      <div className="tabbar">
        <button type="button" className={tab === "ai" ? "active" : ""} onClick={() => setTab("ai")}>🤖 Contra la IA</button>
        <button type="button" className={tab === "pvp" ? "active" : ""} onClick={() => setTab("pvp")}>⚔️ Contra miembros</button>
        <button type="button" className={tab === "teams" ? "active" : ""} onClick={() => setTab("teams")}>🛡️ Mis equipos</button>
      </div>
      {tab === "ai" && <BattleSetup key={team} playerName={playerName} initialTeam={team} />}
      {tab === "pvp" && <PvpLobby />}
      {tab === "teams" && <TeamsZone onFight={(id) => { setTeam(id); setTab("ai"); }} />}
    </>
  );
}
