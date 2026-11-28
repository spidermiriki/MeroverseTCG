"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Plus, Mail, Gift, Settings, Clock } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { PackOpeningModal } from "@/components/packs/PackOpeningModal";
import { getAvailableEnergy, getNextEnergyTime, MAX_ENERGY } from "@/lib/pack-odds";
import { cn, formatEnergyTimer } from "@/lib/utils";

interface Pack {
  id: string;
  name: string;
  collection: string;
  price: number;
  imageUrl: string;
  cardsCount: number;
}

interface UserData {
  coins: number;
  energyCount: number;
  lastEnergyTick: string;
  level: number;
  avatarUrl: string | null;
  username: string;
}

interface Card {
  id: string;
  number: number;
  name: string;
  rarity: string;
  imageUrl: string;
}

export default function HomePage() {
  const [userData, setUserData] = useState<UserData | null>(null);
  const [pack, setPack] = useState<Pack | null>(null);
  const [ownedCount, setOwnedCount] = useState<number>(0);
  const [drawnCards, setDrawnCards] = useState<Card[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // Tick every second for live timer re-render
  const [, setNow] = useState(() => new Date());
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (videoRef.current && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      videoRef.current.pause();
    }
  }, []);

  const fetchData = useCallback(async () => {
    const [userRes, packsRes, collectionRes] = await Promise.all([
      fetch("/api/user"),
      fetch("/api/packs"),
      fetch("/api/collection"),
    ]);
    setUserData(await userRes.json());
    const pd = await packsRes.json();
    setPack(pd.packs?.[0] ?? null);
    const cd = await collectionRes.json();
    setOwnedCount(cd.stats?.owned ?? 0);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const lastTick = userData ? new Date(userData.lastEnergyTick) : new Date();
  const energy = userData ? getAvailableEnergy(userData.energyCount, lastTick) : 0;
  const nextEnergyTime = userData ? getNextEnergyTime(userData.energyCount, lastTick) : null;
  const isMaxEnergy = energy >= MAX_ENERGY;
  const hasFree = energy > 0;
  const canAfford = userData && pack ? userData.coins >= pack.price : false;

  const openPack = async () => {
    if (!pack || loading) return;
    const isFree = hasFree;
    if (!isFree && !canAfford) { setError("Pas assez de pièces ou d'énergie."); return; }
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/packs/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packId: pack.id, isFree }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error);
      else { setDrawnCards(data.cards); await fetchData(); }
    } catch { setError("Erreur réseau."); }
    finally { setLoading(false); }
  };

  return (
    <div className="flex flex-col h-[calc(100svh-96px)] overflow-hidden px-6 pt-6 pb-4 gap-6">
      {/* Barre du joueur */}
      <div className="flex items-center justify-between shrink-0">
        {/* Pièces */}
        <div
          style={{ backdropFilter: "blur(7px)", background: "rgba(18,33,41,0.78)", border: "1px solid #223944", borderRadius: 100 }}
          className="flex items-center gap-2 pl-[10px] pr-2 py-[6px]"
        >
          <Image src="/brand/piece.png" alt="" width={24} height={23} className="object-contain shrink-0" />
          <span className="font-unbounded font-semibold text-[13px] text-mv-text whitespace-nowrap">
            {userData ? userData.coins.toLocaleString("fr-FR") : "—"}
          </span>
          <Link href="/shop">
            <div className="w-[26px] h-[26px] rounded-full bg-mv-accent flex items-center justify-center shrink-0">
              <Plus size={14} color="white" />
            </div>
          </Link>
        </div>

        {/* Avatar centré */}
        <div className="flex flex-col items-center gap-[6px]">
          <div
            className="size-16 rounded-full p-[3px]"
            style={{ background: "linear-gradient(135deg, #ea4316, #f9232f)" }}
          >
            <div className="size-full rounded-full overflow-hidden">
              <Avatar src={userData?.avatarUrl} name={userData?.username} size="lg" className="border-0 w-full h-full" />
            </div>
          </div>
          <span className="font-inter font-semibold text-[11px] text-mv-muted">
            {userData ? `${userData.username} lv.${userData.level}` : "—"}
          </span>
        </div>

        {/* Raccourcis */}
        <div className="flex items-center gap-2">
          <Link href="/messages">
            <div
              style={{ backdropFilter: "blur(7px)", background: "rgba(18,33,41,0.78)", border: "1px solid #223944" }}
              className="size-11 rounded-[22px] flex items-center justify-center"
            >
              <Mail size={20} className="text-mv-muted" />
            </div>
          </Link>
          <Link href="/gifts">
            <div className="relative size-11 flex items-center justify-center">
              <div
                style={{ backdropFilter: "blur(7px)", background: "rgba(18,33,41,0.78)", border: "1px solid #223944" }}
                className="size-11 rounded-[22px] flex items-center justify-center"
              >
                <Gift size={20} className="text-mv-muted" />
              </div>
              <div className="absolute top-[6px] right-[6px] size-[8px] rounded-full bg-mv-accent border-2 border-[#0a1419]" />
            </div>
          </Link>
          <Link href="/settings">
            <div
              style={{ backdropFilter: "blur(7px)", background: "rgba(18,33,41,0.78)", border: "1px solid #223944" }}
              className="size-11 rounded-[22px] flex items-center justify-center"
            >
              <Settings size={20} className="text-mv-muted" />
            </div>
          </Link>
        </div>
      </div>

      {/* Titre MEROVERSE */}
      <h1
        className="font-unbounded font-bold text-[40px] tracking-[-0.4px] text-center shrink-0 leading-[1.1]"
        style={{ textShadow: "0px 0px 24px rgba(249,35,47,0.35)" }}
      >
        <span className="text-mv-text">MERO</span>
        <span className="text-mv-accent">VERSE</span>
      </h1>

      {/* Vitrine booster */}
      <div
        className="flex-1 flex flex-col overflow-hidden rounded-[20px] relative border"
        style={{ borderColor: "#22394a" }}
      >
        {/* Fond de secours (visible si vidéo absente ou en cours de chargement) */}
        <div
          className="absolute inset-0"
          style={{
            background: "radial-gradient(ellipse at 100% 0%, rgba(249,35,47,0.45) 0%, transparent 55%), #122129",
          }}
        />

        {/* Vidéo de fond (paused automatiquement si prefers-reduced-motion) */}
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster="/brand/vitrine-poster.jpg"
        >
          <source src="/brand/vitrine.mp4" type="video/mp4" />
        </video>

        {/* Voile sombre — plus opaque en bas pour lisibilité des pastilles */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: "linear-gradient(to bottom, rgba(0,0,0,0.05) 30%, rgba(0,0,0,0.55) 100%)" }}
        />

        {/* Contenu — relatif z-10, au-dessus de la vidéo */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-between pt-[22px] pb-4 px-4">
        {/* Booster cliquable avec lueurs relatives */}
        <div className="flex-1 flex items-center justify-center">
          {pack ? (
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              onClick={openPack}
              className={cn("cursor-pointer select-none", loading && "opacity-60 pointer-events-none")}
            >
              <div style={{ position: "relative", width: 195, height: 328 }}>
                {/* Lueurs — derrière le booster, pointer-events none */}
                <div style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
                  {/* Lueur orange gauche : 58 % × 105 %, left −5 %, centré vert */}
                  <div style={{
                    position: "absolute", width: "58%", height: "105%",
                    left: "-5%", top: "-2.5%",
                    background: "rgba(234,67,22,0.9)", filter: "blur(11px)", borderRadius: 16,
                  }} />
                  {/* Lueur cyan droite : même dimensions, right −5 % */}
                  <div style={{
                    position: "absolute", width: "58%", height: "105%",
                    right: "-5%", top: "-2.5%",
                    background: "rgba(109,220,253,0.85)", filter: "blur(11px)", borderRadius: 16,
                  }} />
                  {/* Halo orange ellipse gauche : 105 % × 90 %, left −55 % */}
                  <div style={{
                    position: "absolute", width: "105%", height: "90%",
                    left: "-55%", top: "5%",
                    background: "rgba(234,67,22,0.35)", filter: "blur(30px)", borderRadius: "50%",
                  }} />
                  {/* Halo cyan ellipse droite : 105 % × 90 %, right −55 % */}
                  <div style={{
                    position: "absolute", width: "105%", height: "90%",
                    right: "-55%", top: "5%",
                    background: "rgba(109,220,253,0.32)", filter: "blur(30px)", borderRadius: "50%",
                  }} />
                </div>
                {/* Booster image — au-dessus des lueurs */}
                <div style={{
                  position: "relative", zIndex: 1,
                  width: 195, height: 328, borderRadius: 8, overflow: "hidden",
                  boxShadow: "0 0 10px rgba(255,255,255,0.35), 0 14px 24px rgba(0,0,0,0.45)",
                }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={pack.imageUrl} alt={pack.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                </div>
              </div>
            </motion.div>
          ) : (
            <p className="text-mv-muted text-sm">Aucun booster disponible</p>
          )}
        </div>

        {error && (
          <p className="text-xs text-red-400 text-center mb-2">{error}</p>
        )}

        {/* Minuteurs — toujours 3 éléments */}
        <div className="flex items-center gap-2 w-full shrink-0">
          {/* Pastille énergie */}
          <div
            className="flex-1 flex items-center justify-center gap-[6px] px-[10px] py-[9px] rounded-full"
            style={{ background: "rgba(24,43,52,0.78)", backdropFilter: "blur(7px)" }}
          >
            <Image
              src="/brand/eclair.png"
              alt=""
              width={12}
              height={19}
              className="object-contain shrink-0"
              style={{ filter: "drop-shadow(0 0 3px rgba(109,220,253,0.7))" }}
            />
            <span className="font-inter font-semibold text-[11px] text-mv-text whitespace-nowrap">
              {`Énergie ${energy}/${MAX_ENERGY}`}
            </span>
          </div>

          {/* Pastille recharge / max (toujours visible) */}
          <div
            className="flex-1 flex items-center justify-center gap-[6px] px-[10px] py-[9px] rounded-full"
            style={{ background: "rgba(24,43,52,0.78)", backdropFilter: "blur(7px)" }}
          >
            <Clock size={14} style={{ color: "#6ddcfd" }} className="shrink-0" />
            <span className="font-inter font-semibold text-[11px] text-mv-text whitespace-nowrap">
              {isMaxEnergy ? "Énergie au max" : nextEnergyTime ? formatEnergyTimer(nextEnergyTime) : "—"}
            </span>
          </div>

          {/* Badge collection */}
          <div
            className="size-10 rounded-[20px] flex items-center justify-center shrink-0 border-2 border-[#0a1419]"
            style={{ background: "#6ddcfd" }}
          >
            <span className="font-extrabold text-[11px] text-[#1d3545]">{ownedCount}</span>
          </div>
        </div>
        </div>{/* fin content z-10 */}
      </div>{/* fin vitrine panel */}

      {drawnCards && (
        <PackOpeningModal cards={drawnCards} onClose={() => setDrawnCards(null)} />
      )}
    </div>
  );
}
