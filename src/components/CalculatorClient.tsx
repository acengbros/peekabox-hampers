"use client";

import React, { useState } from "react";
import {
  Calculator,
  Tag,
  TrendingUp,
  AlertTriangle,
  ShieldCheck,
  Wallet,
  PiggyBank,
} from "lucide-react";
import { formatRupiah } from "@/lib/bom";

interface CalculatorEdition {
  id: string;
  name: string;
  selling_price: number;
  hpp: number;
}

interface Props {
  editions: CalculatorEdition[];
  defaultShopeeFee?: number;
  defaultReinvestPct: number;
  initialRevolvingCapital: number;
}

function ShopeeFeeBreakdownInputs({
  adminPct,
  setAdminPct,
  useGox,
  setUseGox,
  goxPct,
  setGoxPct,
  biayaProses,
  setBiayaProses,
  extraPct,
  setExtraPct,
  totalFeeLabel,
}: {
  adminPct: number;
  setAdminPct: (v: number) => void;
  useGox: boolean;
  setUseGox: (v: boolean) => void;
  goxPct: number;
  setGoxPct: (v: number) => void;
  biayaProses: number;
  setBiayaProses: (v: number) => void;
  extraPct: number;
  setExtraPct: (v: number) => void;
  totalFeeLabel: string;
}) {
  return (
    <div className="p-4 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-extrabold uppercase tracking-wider text-[#18181B]">
          Rincian Potongan Shopee 2026
        </p>
        <span className="px-2.5 py-0.5 rounded-full bg-[#18181B] text-[#FFB6C1] text-[11px] font-bold">
          {totalFeeLabel}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        <div>
          <label className="block text-xs font-bold mb-1">Biaya Admin Shopee (%)</label>
          <input
            type="number"
            min={0}
            max={95}
            step="any"
            value={adminPct}
            onChange={(e) => setAdminPct(Number(e.target.value))}
            className="w-full h-10 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-bold">Gratis Ongkir XTRA (%)</label>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#18181B] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useGox}
                onChange={(e) => setUseGox(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#18181B]"
              />
              Aktif
            </label>
          </div>
          <input
            type="number"
            min={0}
            max={95}
            step="any"
            disabled={!useGox}
            value={goxPct}
            onChange={(e) => setGoxPct(Number(e.target.value))}
            className="w-full h-10 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 disabled:bg-zinc-100 disabled:text-zinc-400"
          />
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">
            Biaya Proses Pesanan (Rp)
          </label>
          <input
            type="number"
            min={0}
            step="any"
            value={biayaProses}
            onChange={(e) => setBiayaProses(Number(e.target.value))}
            className="w-full h-10 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
          />
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">
            Opsional — Promo XTRA / Pre-Order (%)
          </label>
          <input
            type="number"
            min={0}
            max={95}
            step="any"
            placeholder="0 (misal 4.5 atau 3)"
            value={extraPct}
            onChange={(e) => setExtraPct(Number(e.target.value))}
            className="w-full h-10 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
          />
        </div>
      </div>
    </div>
  );
}

export default function CalculatorClient({
  editions,
  defaultReinvestPct,
  initialRevolvingCapital,
}: Props) {
  const [tab, setTab] = useState<"PRICING" | "PROMO" | "SCALING">("PRICING");

  // Tarif Potongan Shopee 2026 (dipakai bersama di Tab 1 & Tab 2)
  const [adminPct, setAdminPct] = useState(10);
  const [useGox, setUseGox] = useState(true);
  const [goxPct, setGoxPct] = useState(11);
  const [biayaProses, setBiayaProses] = useState(1250);
  const [extraPct, setExtraPct] = useState(0);

  const safeAdminPct = Math.max(0, Number.isFinite(adminPct) ? adminPct : 0);
  const safeGoxPct = useGox ? Math.max(0, Number.isFinite(goxPct) ? goxPct : 0) : 0;
  const safeExtraPct = Math.max(0, Number.isFinite(extraPct) ? extraPct : 0);
  const safeBiayaProses = Math.max(0, Number.isFinite(biayaProses) ? biayaProses : 0);

  const totalFeePct = safeAdminPct + safeGoxPct + safeExtraPct;
  const totalFeePctDisplay = Number(totalFeePct.toFixed(2));
  const totalFeeLabel = `${totalFeePctDisplay}% + ${formatRupiah(safeBiayaProses)}`;

  // Tab 1: Reverse Pricing & Auto-Split
  const [priceEdId, setPriceEdId] = useState(editions[0]?.id || "");
  const [targetProfit, setTargetProfit] = useState(25000);
  const [reinvestPct, setReinvestPct] = useState(defaultReinvestPct);

  const selectedPriceEd = editions.find((e) => e.id === priceEdId) || editions[0];
  const baseHpp = selectedPriceEd?.hpp || 0;
  const safeTargetProfit = Math.max(0, targetProfit);
  const minPriceWa = baseHpp + safeTargetProfit;
  const clampedTotalFeePct = Math.min(95, totalFeePct);
  const minPriceShopee = Math.ceil(
    (baseHpp + safeTargetProfit + safeBiayaProses) / (1 - clampedTotalFeePct / 100)
  );
  const potonganRupiah = minPriceShopee - (baseHpp + safeTargetProfit);
  const splitReinvest = Math.round((safeTargetProfit * reinvestPct) / 100);
  const splitOwnerTake = safeTargetProfit - splitReinvest;
  const totalBackToCapital = baseHpp + splitReinvest;

  // Tab 2: Promo Margin Guard
  const [promoEdId, setPromoEdId] = useState(editions[0]?.id || "");
  const selectedPromoEd = editions.find((e) => e.id === promoEdId) || editions[0];
  const [promoPrice, setPromoPrice] = useState(editions[0]?.selling_price || 79000);
  const [promoType, setPromoType] = useState<"PERCENT" | "NOMINAL">("PERCENT");
  const [promoValue, setPromoValue] = useState(10);
  const [promoChannel, setPromoChannel] = useState<"SHOPEE" | "DIRECT_WA_IG">("SHOPEE");

  function handlePromoEditionChange(id: string) {
    setPromoEdId(id);
    const ed = editions.find((e) => e.id === id);
    if (ed) setPromoPrice(ed.selling_price);
  }

  const promoDiscount =
    promoType === "PERCENT"
      ? Math.round((promoPrice * Math.min(100, Math.max(0, promoValue))) / 100)
      : Math.max(0, promoValue);
  const finalPromoPrice = Math.max(0, promoPrice - promoDiscount);
  const promoPctFee =
    promoChannel === "SHOPEE" ? Math.round((finalPromoPrice * totalFeePct) / 100) : 0;
  const promoProcessFee = promoChannel === "SHOPEE" ? safeBiayaProses : 0;
  const promoPlatformFee = promoPctFee + promoProcessFee;
  const promoHpp = selectedPromoEd?.hpp || 0;
  const promoNetProfit = finalPromoPrice - promoHpp - promoPlatformFee;
  const promoMarginPct =
    finalPromoPrice > 0 ? Number(((promoNetProfit / finalPromoPrice) * 100).toFixed(1)) : 0;

  // Tab 3: Growth & Scaling Forecaster
  const defaultAvgHpp =
    editions.length > 0
      ? Math.round(editions.reduce((s, e) => s + e.hpp, 0) / editions.length)
      : 30000;

  const [scaleCapital, setScaleCapital] = useState(
    initialRevolvingCapital > defaultAvgHpp ? initialRevolvingCapital : defaultAvgHpp * 8
  );
  const [scaleHpp, setScaleHpp] = useState(defaultAvgHpp);
  const [scaleProfitPerPkg, setScaleProfitPerPkg] = useState(25000);
  const [scaleReinvestPct, setScaleReinvestPct] = useState(defaultReinvestPct);

  const safeHpp = Math.max(1000, scaleHpp);
  const reinvestPerPkg = Math.max(0, Math.round((scaleProfitPerPkg * scaleReinvestPct) / 100));
  const currentCapacity = Math.max(1, Math.floor(scaleCapital / safeHpp));

  const milestones = [
    15,
    25,
    50,
    Math.ceil(currentCapacity * 1.5),
    currentCapacity * 2,
    currentCapacity * 3,
  ]
    .filter((v, idx, arr) => v > currentCapacity && arr.indexOf(v) === idx)
    .sort((a, b) => a - b);

  const milestoneRows = milestones.map((targetCap) => {
    const capitalNeeded = targetCap * safeHpp;
    const gap = Math.max(0, capitalNeeded - scaleCapital);
    const pkgsNeeded =
      reinvestPerPkg > 0 ? Math.ceil(gap / reinvestPerPkg) : Infinity;
    return { targetCap, capitalNeeded, gap, pkgsNeeded };
  });

  // Simulasi batch demi batch (hingga 8 batch)
  const batchSimulation: {
    batch: number;
    startCapital: number;
    capacity: number;
    reinvestAdded: number;
    ownerTake: number;
    endCapital: number;
  }[] = [];

  let runningCap = Math.max(0, scaleCapital);
  const ownerPerPkg = Math.max(0, scaleProfitPerPkg - reinvestPerPkg);
  for (let b = 1; b <= 8; b++) {
    const cap = Math.floor(runningCap / safeHpp);
    const reinv = cap * reinvestPerPkg;
    const ownerTake = cap * ownerPerPkg;
    const endCap = runningCap + reinv;
    batchSimulation.push({
      batch: b,
      startCapital: runningCap,
      capacity: cap,
      reinvestAdded: reinv,
      ownerTake,
      endCapital: endCap,
    });
    runningCap = endCap;
  }

  return (
    <div className="w-full space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-[#FFEBF0] text-[#18181B] border border-[#FAD1DE] mb-2">
          Khusus Owner • Capital Compounding &amp; Margin Guard
        </span>
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18181B]">
          Kalkulator Bisnis &amp; Auto-Reinvestment
        </h2>
        <p className="text-sm text-zinc-600 mt-1">
          Hitung harga jual aman marketplace, uji batas diskon promo, dan proyeksikan pertumbuhan modal batch.
        </p>
      </div>

      {/* 3 Tabs */}
      <div className="w-full flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-[#FAD1DE]">
        <button
          type="button"
          onClick={() => setTab("PRICING")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition ${
            tab === "PRICING"
              ? "bg-[#18181B] text-[#FFB6C1]"
              : "text-zinc-600 hover:bg-[#FFEBF0]"
          }`}
        >
          <Calculator className="w-4 h-4 shrink-0" />
          1. Reverse Pricing &amp; Auto-Split
        </button>
        <button
          type="button"
          onClick={() => setTab("PROMO")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition ${
            tab === "PROMO"
              ? "bg-[#18181B] text-[#FFB6C1]"
              : "text-zinc-600 hover:bg-[#FFEBF0]"
          }`}
        >
          <Tag className="w-4 h-4 shrink-0" />
          2. Promo Margin Guard
        </button>
        <button
          type="button"
          onClick={() => setTab("SCALING")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition ${
            tab === "SCALING"
              ? "bg-[#18181B] text-[#FFB6C1]"
              : "text-zinc-600 hover:bg-[#FFEBF0]"
          }`}
        >
          <TrendingUp className="w-4 h-4 shrink-0" />
          3. Growth &amp; Scaling Forecaster
        </button>
      </div>

      {/* TAB 1: REVERSE PRICING & AUTO-SPLIT */}
      {tab === "PRICING" && (
        <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div className="bg-white rounded-3xl border border-[#FAD1DE] p-5 sm:p-6 space-y-4">
            <h3 className="font-extrabold text-base text-[#18181B]">
              Parameter Harga &amp; Target Laba
            </h3>
            <div className="space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-bold mb-1">Pilih Edisi Hampers</label>
                <select
                  value={priceEdId}
                  onChange={(e) => setPriceEdId(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
                >
                  {editions.map((ed) => (
                    <option key={ed.id} value={ed.id}>
                      {ed.name} — HPP Real-time: {formatRupiah(ed.hpp)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Target Laba Bersih per Paket (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={targetProfit}
                    onChange={(e) => setTargetProfit(Number(e.target.value))}
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Rasio Reinvestasi (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    value={reinvestPct}
                    onChange={(e) => setReinvestPct(Number(e.target.value))}
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
                  />
                </div>
              </div>

              <ShopeeFeeBreakdownInputs
                adminPct={adminPct}
                setAdminPct={setAdminPct}
                useGox={useGox}
                setUseGox={setUseGox}
                goxPct={goxPct}
                setGoxPct={setGoxPct}
                biayaProses={biayaProses}
                setBiayaProses={setBiayaProses}
                extraPct={extraPct}
                setExtraPct={setExtraPct}
                totalFeeLabel={totalFeeLabel}
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="bg-white rounded-3xl border border-[#FAD1DE] p-5">
                <p className="text-xs font-bold text-zinc-500 uppercase">
                  Harga Minimal WA / IG (0% Fee)
                </p>
                <p className="text-2xl font-extrabold text-[#18181B] mt-2">
                  {formatRupiah(minPriceWa)}
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  HPP {formatRupiah(baseHpp)} + Laba {formatRupiah(safeTargetProfit)}
                </p>
              </div>

              <div className="bg-gradient-to-br from-[#141414] to-[#221a1e] text-white rounded-2xl border border-white/[0.08] p-5 shadow-soft-elevated">
                <p className="text-xs font-bold text-[#FFB6C1] uppercase">
                  HARGA MINIMAL SHOPEE ({totalFeeLabel})
                </p>
                <p className="text-2xl font-extrabold text-white mt-2">
                  {formatRupiah(minPriceShopee)}
                </p>
                <p className="text-xs text-zinc-400 mt-1">
                  Total potongan {formatRupiah(potonganRupiah)}/paket ({totalFeePctDisplay}% +{" "}
                  {formatRupiah(safeBiayaProses)})
                </p>
              </div>
            </div>

            <div className="bg-[#FFEBF0] rounded-3xl border border-[#FF85A2] p-5 space-y-3">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#18181B]">
                Auto-Split Per 1 Paket Terjual
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white rounded-2xl p-3.5 border border-[#FAD1DE]">
                  <p className="text-[11px] font-bold text-zinc-500 flex items-center gap-1">
                    <Wallet className="w-3.5 h-3.5 text-[#FF85A2]" /> Masuk Modal Berputar
                  </p>
                  <p className="text-lg font-extrabold text-[#18181B] mt-1">
                    {formatRupiah(totalBackToCapital)}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    HPP {formatRupiah(baseHpp)} + Reinvest {formatRupiah(splitReinvest)}
                  </p>
                </div>
                <div className="bg-white rounded-2xl p-3.5 border border-[#FAD1DE]">
                  <p className="text-[11px] font-bold text-zinc-500 flex items-center gap-1">
                    <PiggyBank className="w-3.5 h-3.5 text-[#18181B]" /> Kantong Profit Owner
                  </p>
                  <p className="text-lg font-extrabold text-[#18181B] mt-1">
                    {formatRupiah(splitOwnerTake)}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {100 - reinvestPct}% dari target laba bersih
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PROMO MARGIN GUARD */}
      {tab === "PROMO" && (
        <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div className="bg-white rounded-3xl border border-[#FAD1DE] p-5 sm:p-6 space-y-4">
            <h3 className="font-extrabold text-base text-[#18181B]">
              Simulasi Diskon &amp; Voucher
            </h3>
            <div className="space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-bold mb-1">Pilih Edisi</label>
                <select
                  value={promoEdId}
                  onChange={(e) => handlePromoEditionChange(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
                >
                  {editions.map((ed) => (
                    <option key={ed.id} value={ed.id}>
                      {ed.name} (HPP: {formatRupiah(ed.hpp)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Harga Jual Normal (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={promoPrice}
                    onChange={(e) => setPromoPrice(Number(e.target.value))}
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Channel Penjualan</label>
                  <select
                    value={promoChannel}
                    onChange={(e) =>
                      setPromoChannel(e.target.value as "SHOPEE" | "DIRECT_WA_IG")
                    }
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
                  >
                    <option value="SHOPEE">Shopee ({totalFeeLabel})</option>
                    <option value="DIRECT_WA_IG">WhatsApp / IG (Fee 0%)</option>
                  </select>
                </div>
              </div>

              {promoChannel === "SHOPEE" && (
                <ShopeeFeeBreakdownInputs
                  adminPct={adminPct}
                  setAdminPct={setAdminPct}
                  useGox={useGox}
                  setUseGox={setUseGox}
                  goxPct={goxPct}
                  setGoxPct={setGoxPct}
                  biayaProses={biayaProses}
                  setBiayaProses={setBiayaProses}
                  extraPct={extraPct}
                  setExtraPct={setExtraPct}
                  totalFeeLabel={totalFeeLabel}
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Tipe Diskon</label>
                  <select
                    value={promoType}
                    onChange={(e) => setPromoType(e.target.value as "PERCENT" | "NOMINAL")}
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
                  >
                    <option value="PERCENT">Persentase (%)</option>
                    <option value="NOMINAL">Voucher Nominal (Rp)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Nilai Diskon ({promoType === "PERCENT" ? "%" : "Rp"})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={promoValue}
                    onChange={(e) => setPromoValue(Number(e.target.value))}
                    className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {promoNetProfit <= 0 ? (
              <div className="p-5 rounded-3xl bg-red-600 text-white border-2 border-[#111111] flex items-start gap-3 shadow-md">
                <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-black text-base uppercase">
                    BAHAYA: Promo Memakan Modal Pokok!
                  </h4>
                  <p className="text-xs sm:text-sm text-red-100 mt-1">
                    Rugi {formatRupiah(Math.abs(promoNetProfit))} per paket. Kurangi diskon atau alihkan promo ke jalur WA/IG.
                  </p>
                </div>
              </div>
            ) : promoMarginPct < 10 ? (
              <div className="p-5 rounded-3xl bg-amber-100 text-amber-950 border-2 border-amber-400 flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5 text-amber-700" />
                <div>
                  <h4 className="font-extrabold text-base">
                    Waspada: Margin Sangat Tipis ({promoMarginPct}%)
                  </h4>
                  <p className="text-xs mt-1">
                    Sisa laba bersih hanya {formatRupiah(promoNetProfit)}/paket sebelum biaya packing tak terduga.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-5 rounded-3xl bg-[#FFEBF0] text-[#18181B] border-2 border-[#FF85A2] flex items-start gap-3">
                <ShieldCheck className="w-6 h-6 shrink-0 mt-0.5 text-[#18181B]" />
                <div>
                  <h4 className="font-extrabold text-base">
                    Promo Aman ({promoMarginPct}% Margin Bersih)
                  </h4>
                  <p className="text-xs text-zinc-700 mt-1">
                    Diskon tidak mengganggu modal pokok dan masih menghasilkan profit sehat.
                  </p>
                </div>
              </div>
            )}

            <div className="bg-white rounded-3xl border border-[#FAD1DE] p-5 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-600">Harga Setelah Diskon</span>
                <strong>{formatRupiah(finalPromoPrice)}</strong>
              </div>
              {promoChannel === "SHOPEE" ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-zinc-600">
                      Potongan Fee Shopee ({totalFeePctDisplay}%)
                    </span>
                    <strong className="text-rose-700">-{formatRupiah(promoPctFee)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-600">Biaya Proses Pesanan Shopee</span>
                    <strong className="text-rose-700">-{formatRupiah(promoProcessFee)}</strong>
                  </div>
                </>
              ) : (
                <div className="flex justify-between">
                  <span className="text-zinc-600">Potongan Fee (WhatsApp / IG)</span>
                  <strong className="text-zinc-600">-Rp 0</strong>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-zinc-600">HPP Bahan Baku</span>
                <strong className="text-rose-700">-{formatRupiah(promoHpp)}</strong>
              </div>
              <div className="pt-2.5 border-t border-[#FAD1DE] flex justify-between text-base">
                <span className="font-extrabold">Sisa Laba Bersih</span>
                <strong
                  className={promoNetProfit <= 0 ? "text-red-600 font-black" : "text-[#18181B] font-black"}
                >
                  {formatRupiah(promoNetProfit)}
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GROWTH & SCALING FORECASTER */}
      {tab === "SCALING" && (
        <div className="w-full space-y-5">
          <div className="bg-white rounded-3xl border border-[#FAD1DE] p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-sm items-end">
            <div>
              <label className="block text-xs font-bold mb-1">Modal Saat Ini (Rp)</label>
              <input
                type="number"
                min={0}
                value={scaleCapital}
                onChange={(e) => setScaleCapital(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Rata-rata HPP / Paket (Rp)</label>
              <input
                type="number"
                min={1000}
                value={scaleHpp}
                onChange={(e) => setScaleHpp(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Laba Bersih / Paket (Rp)</label>
              <input
                type="number"
                min={0}
                value={scaleProfitPerPkg}
                onChange={(e) => setScaleProfitPerPkg(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Rasio Reinvestasi (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={scaleReinvestPct}
                onChange={(e) => setScaleReinvestPct(Number(e.target.value))}
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
              />
            </div>
          </div>

          {/* Target Milestones */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-stretch">
            <div className="h-full bg-gradient-to-br from-[#141414] to-[#221a1e] text-white rounded-2xl p-5 border border-white/[0.08] shadow-soft-elevated flex flex-col justify-between">
              <p className="text-[11px] text-zinc-400 uppercase font-bold">Kapasitas Batch Kini</p>
              <p className="text-2xl font-extrabold text-[#FFB6C1] mt-1">
                {currentCapacity} paket
              </p>
              <p className="text-[11px] text-zinc-400 mt-1">
                Reinvest +{formatRupiah(reinvestPerPkg)}/paket terjual
              </p>
            </div>
            {milestoneRows.slice(0, 3).map((m) => (
              <div
                key={m.targetCap}
                className="h-full bg-white rounded-2xl p-5 border border-[#FAD1DE] flex flex-col justify-between"
              >
                <p className="text-[11px] text-zinc-500 uppercase font-bold">
                  Naik ke {m.targetCap} Paket/Batch
                </p>
                <p className="text-2xl font-extrabold text-[#18181B] mt-1">
                  {Number.isFinite(m.pkgsNeeded) ? `Jual ${m.pkgsNeeded} paket` : "N/A"}
                </p>
                <p className="text-[11px] text-zinc-500 mt-1">
                  Butuh modal {formatRupiah(m.capitalNeeded)}
                </p>
              </div>
            ))}
          </div>

          {/* Batch Compounding Table */}
          <div className="bg-white rounded-3xl border border-[#FAD1DE] p-5 sm:p-6 space-y-3">
            <h3 className="font-extrabold text-base text-[#18181B]">
              Tabel Proyeksi Compounding per Batch (8 Putaran)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-[#FFEBF0] text-zinc-700 border-b border-[#FAD1DE]">
                    <th className="py-2.5 px-3">Batch</th>
                    <th className="py-2.5 px-3">Modal Awal</th>
                    <th className="py-2.5 px-3">Kapasitas Produksi</th>
                    <th className="py-2.5 px-3">Reinvestasi ke Modal</th>
                    <th className="py-2.5 px-3">Profit Owner</th>
                    <th className="py-2.5 px-3">Modal Akhir Batch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#FAD1DE]/50">
                  {batchSimulation.map((row) => (
                    <tr key={row.batch}>
                      <td className="py-2.5 px-3 font-extrabold">Batch #{row.batch}</td>
                      <td className="py-2.5 px-3">{formatRupiah(row.startCapital)}</td>
                      <td className="py-2.5 px-3 font-bold text-[#18181B]">
                        {row.capacity} paket
                      </td>
                      <td className="py-2.5 px-3 text-emerald-700 font-bold">
                        +{formatRupiah(row.reinvestAdded)}
                      </td>
                      <td className="py-2.5 px-3 font-semibold">{formatRupiah(row.ownerTake)}</td>
                      <td className="py-2.5 px-3 font-extrabold text-[#18181B]">
                        {formatRupiah(row.endCapital)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
