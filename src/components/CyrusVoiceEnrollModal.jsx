import React, { useState } from "react";
import { Mic, CheckCircle2, Trash2, X, ShieldCheck } from "lucide-react";
import {
  loadVoicePrint,
  clearVoicePrint,
  recordOwnerVoiceSample,
} from "../utils/cyrusVoicePrint";

export default function CyrusVoiceEnrollModal({ isOpen, onClose, onProfileChange }) {
  const [profile, setProfile] = useState(() => loadVoicePrint());
  const [isRecording, setIsRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const handleRecord = async () => {
    setError("");
    setIsRecording(true);
    setProgress(0);
    try {
      const saved = await recordOwnerVoiceSample(3200, (pct) => setProgress(pct));
      setProfile(saved);
      if (onProfileChange) onProfileChange(saved);
    } catch (err) {
      setError(err.message || "ไม่สามารถเข้าถึงไมโครโฟนได้");
    } finally {
      setIsRecording(false);
    }
  };

  const handleClear = () => {
    clearVoicePrint();
    setProfile(null);
    if (onProfileChange) onProfileChange(null);
  };

  return (
    <div className="fixed inset-0 z-[260] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-cyan-400/40 p-5 text-white shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-black text-sm text-cyan-300">
            <ShieldCheck size={18} /> จดจำเสียงเจ้าของเครื่อง
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20"
          >
            <X size={15} />
          </button>
        </div>

        <div className="rounded-2xl bg-slate-800/80 border border-white/10 p-3.5 text-center space-y-1.5">
          <div className="text-[11px] text-slate-400">กดปุ่มแล้วอ่านประโยคนี้ให้ชัดเจน (3 วินาที)</div>
          <div className="text-base font-black text-emerald-300">
            "สวัสดี ไซรัส วันนี้สบายดีไหม"
          </div>
        </div>

        {isRecording && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] text-cyan-300 font-bold">
              <span>กำลังบันทึกเสียงตัวอย่าง...</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-100"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="text-xs text-rose-300 bg-rose-500/15 border border-rose-500/30 rounded-xl p-2.5">
            {error}
          </div>
        )}

        {profile && !isRecording && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-3 py-2.5">
            <div className="flex items-center gap-2 text-xs text-emerald-300 font-bold">
              <CheckCircle2 size={15} />
              <span>จดจำเสียงแล้ว (โทน {profile.avgPitch} Hz)</span>
            </div>
            <button
              type="button"
              onClick={handleClear}
              className="text-rose-300 hover:text-rose-200 p-1"
              title="ล้างเสียงตัวอย่าง"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}

        <button
          type="button"
          disabled={isRecording}
          onClick={handleRecord}
          className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:brightness-110 disabled:opacity-60 text-slate-950 font-black text-sm flex items-center justify-center gap-2"
        >
          <Mic size={17} />
          {isRecording ? "กำลังฟังเสียงคุณ..." : profile ? "บันทึกเสียงใหม่อีกครั้ง" : "เริ่มบันทึกเสียงตัวอย่าง"}
        </button>
      </div>
    </div>
  );
}
