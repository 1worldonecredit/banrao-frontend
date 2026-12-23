import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Sparkles,
  X,
  Send,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RotateCcw,
  StopCircle,
  ScanLine,
} from "lucide-react";

const RAW_API_URL = import.meta.env.VITE_API_URL || "https://api.banrao.life";
const API_URL = String(RAW_API_URL)
  .trim()
  .replace(/^\[.*\]\((.*)\)$/, "$1")
  .replace(/\/+$/, "");

const THAI_DIGITS = [
  "ศูนย์",
  "หนึ่ง",
  "สอง",
  "สาม",
  "สี่",
  "ห้า",
  "หก",
  "เจ็ด",
  "แปด",
  "เก้า",
];

function digitsToThaiWords(digitStr) {
  return String(digitStr)
    .split("")
    .map((ch) => THAI_DIGITS[Number(ch)] ?? ch)
    .join(" ");
}

// จัดรูปแบบเลขบัตรประชาชน 13 หลักบนหน้าจอและในแชตให้เป็น x-xxxx-xxxxx-xx-x
function formatCitizenIdsInDisplayText(text) {
  if (!text) return "";
  return String(text).replace(
    /(^|[^\d])(\d{13})(?!\d)/g,
    (_, prefix, d) =>
      `${prefix}${d.slice(0, 1)}-${d.slice(1, 5)}-${d.slice(5, 10)}-${d.slice(10, 12)}-${d.slice(12, 13)}`
  );
}

// แปลงเลขบัตรประชาชนก่อนส่งให้ระบบเสียง (TTS) อ่านเป็นตัวเลขทีละหลัก เว้นจังหวะแบบฟอร์มบัตร (1 - 4 - 5 - 2 - 1)
function formatTextForThaiSpeech(text) {
  if (!text) return "";
  let out = String(text);

  // 1) เลขบัตรที่มีขีดหรือเว้นวรรคตามฟอร์มบัตรอยู่แล้ว (เช่น 3-6701-01158-57-2)
  out = out.replace(
    /(^|[^\d])(\d)[\s-](\d{4})[\s-](\d{5})[\s-](\d{2})[\s-](\d)(?!\d)/g,
    (_, prefix, g1, g2, g3, g4, g5) => {
      const sep = prefix && !/\s$/.test(prefix) ? " " : "";
      return `${prefix}${sep}${digitsToThaiWords(g1)}, ${digitsToThaiWords(g2)}, ${digitsToThaiWords(g3)}, ${digitsToThaiWords(g4)}, ${digitsToThaiWords(g5)}`;
    }
  );

  // 2) เลขบัตร 13 หลักติดกัน (เช่น 3670101158572) -> แบ่ง 1 - 4 - 5 - 2 - 1 แล้วอ่านทีละหลัก
  out = out.replace(/(^|[^\d])(\d{13})(?!\d)/g, (_, prefix, d) => {
    const sep = prefix && !/\s$/.test(prefix) ? " " : "";
    const g1 = d.slice(0, 1);
    const g2 = d.slice(1, 5);
    const g3 = d.slice(5, 10);
    const g4 = d.slice(10, 12);
    const g5 = d.slice(12, 13);
    return `${prefix}${sep}${digitsToThaiWords(g1)}, ${digitsToThaiWords(g2)}, ${digitsToThaiWords(g3)}, ${digitsToThaiWords(g4)}, ${digitsToThaiWords(g5)}`;
  });

  // 3) ตัวเลขยาว 9-12 หลัก (เช่น ตอนแจ้งว่าเลขบัตรไม่ครบ) ให้อ่านทีละตัวเช่นกัน
  out = out.replace(/(^|[^\d])(\d{9,12})(?!\d)/g, (_, prefix, d) => {
    const sep = prefix && !/\s$/.test(prefix) ? " " : "";
    return `${prefix}${sep}${digitsToThaiWords(d)}`;
  });

  // 4) ตัดวงเล็บวันที่ ค.ศ. เช่น (1971-01-10) ออกตอนอ่านเสียง เพื่อไม่ให้อ่านวันที่ซ้ำสองรอบ
  out = out.replace(/\s*\(\d{4}-\d{2}-\d{2}\)/g, "");

  return out;
}

function splitTextForTTS(text, maxLen = 150) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const words = clean.split(" ");
  const chunks = [];
  let current = "";

  for (const w of words) {
    if ((current + " " + w).trim().length <= maxLen) {
      current = (current + " " + w).trim();
    } else {
      if (current) chunks.push(current);
      if (w.length > maxLen) {
        for (let i = 0; i < w.length; i += maxLen) {
          chunks.push(w.slice(i, i + maxLen));
        }
        current = "";
      } else {
        current = w;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export default function PopulationVoiceAssistant({
  villageId,
  userName = "ผู้ใช้งาน",
  locationContext,
  households = [],
  selectedHousehold,
  onDataChanged,
  onOpenIdScanner,
}) {
  const [isOpen, setIsOpen] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [autoListen, setAutoListen] = useState(true);

  const [status, setStatus] = useState("IDLE");
  const [interimText, setInterimText] = useState("");
  const [manualInput, setManualInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [draftState, setDraftState] = useState({});
  const [confirmationCard, setConfirmationCard] = useState(null);
  const [needTapToStartAudio, setNeedTapToStartAudio] = useState(false);

  const audioRef = useRef(null);
  const utterRef = useRef(null);
  const speakSessionRef = useRef(0);
  const recognitionRef = useRef(null);
  const chatEndRef = useRef(null);
  const hasGreetedRef = useRef(false);
  const isMountedRef = useRef(true);

  const voiceEnabledRef = useRef(voiceEnabled);
  const autoListenRef = useRef(autoListen);
  const messagesRef = useRef(messages);
  const draftStateRef = useRef(draftState);

  useEffect(() => { voiceEnabledRef.current = voiceEnabled; }, [voiceEnabled]);
  useEffect(() => { autoListenRef.current = autoListen; }, [autoListen]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { draftStateRef.current = draftState; }, [draftState]);

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  useEffect(() => {
    if (selectedHousehold?.household_id) {
      setDraftState((prev) => ({
        ...prev,
        active_household_id: selectedHousehold.household_id,
        active_house_no: selectedHousehold.house_no,
        expected_member_count: selectedHousehold.expected_member_count,
      }));
    }
  }, [selectedHousehold]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, confirmationCard, interimText]);

  const stopSpeaking = useCallback(() => {
    speakSessionRef.current += 1;
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
      } catch {}
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    utterRef.current = null;
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    setInterimText("");
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopSpeaking();
      stopListening();
    };
  }, [stopSpeaking, stopListening]);

  const sendMessageToAI = useCallback(
    async (spokenText) => {
      const cleanText = String(spokenText || "").trim();
      if (!cleanText) return;

      if (/สแกนบัตร|แสกนบัตร|ถ่ายรูปบัตร|ถ่ายบัตร/i.test(cleanText) && onOpenIdScanner) {
        stopSpeaking();
        stopListening();
        setMessages((prev) => [
          ...prev,
          { role: "user", text: cleanText },
          { role: "assistant", text: "เปิดโหมดสแกนบัตรประชาชนให้แล้วครับ สามารถถ่ายรูปบัตรได้เลยครับ" },
        ]);
        speakText("เปิดโหมดสแกนบัตรประชาชนให้แล้วครับ สามารถถ่ายรูปบัตรได้เลยครับ", false);
        onOpenIdScanner();
        return;
      }

      setNeedTapToStartAudio(false);
      stopSpeaking();
      stopListening();
      setStatus("THINKING");

      const nextHistory = [...messagesRef.current, { role: "user", text: cleanText }];
      setMessages(nextHistory);

      try {
        const res = await fetch(`${API_URL}/api/ai/population-assistant`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            village_id: villageId,
            user_name: userName,
            village_context: locationContext || {},
            user_message: cleanText,
            messages: nextHistory,
            draft_state: draftStateRef.current,
          }),
        });

        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          throw new Error(`HTTP_${res.status}`);
        }

        const data = await res.json();
        const reply =
          data.reply_speech ||
          "ขออภัยครับ ระบบไม่ได้รับคำตอบ รบกวนลองพูดอีกครั้งนะครับ";

        if (!isMountedRef.current) return;

        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: reply, debug: data.debug_error || "" },
        ]);
        if (data.draft_state) setDraftState(data.draft_state);
        setConfirmationCard(
          data.needs_confirmation && data.confirmation_card ? data.confirmation_card : null
        );

        if (data.data_changed || data.focus_household_id) {
          onDataChanged?.(data.focus_household_id || null);
        }

        // หากผู้ใช้บอกพัก/จบการสนทนา หรือผู้ช่วยกล่าวลา ไม่ต้องเปิดไมค์ฟังต่ออัตโนมัติ
        const isFarewell =
          /พักแค่นี้|พอแค่นี้|หยุดก่อน|เลิกคุย|ปิดไมค์|ไม่ทำแล้ว|ไม่มีแล้ว/i.test(cleanText) ||
          /พักผ่อนตามสบาย|เรียกผมได้ตลอดเวลา|สวัสดีครับ\s*$/i.test(reply);

        speakText(reply, Boolean(data.success) && !isFarewell);
      } catch (err) {
        if (!isMountedRef.current) return;
        let errMsg = "ขออภัยครับ เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ ลองพูดใหม่อีกครั้งนะครับ";
        if (err?.message === "HTTP_404") {
          errMsg =
            "ยังไม่พบเส้น API ผู้ช่วยเสียงบนเซิร์ฟเวอร์ (404) กรุณาเช็กการเชื่อม populationVoiceRoutes ในไฟล์ server.js ของ Backend ครับ";
        }
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: errMsg, debug: err?.message || "" },
        ]);
        speakText(errMsg, false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [villageId, userName, locationContext, onDataChanged, onOpenIdScanner, stopSpeaking, stopListening]
  );

  const startListening = useCallback(() => {
    const SpeechRec =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRec) {
      alert("เบราว์เซอร์นี้ไม่รองรับการสั่งงานด้วยเสียง แนะนำใช้ Google Chrome หรือพิมพ์ในช่องด้านล่างแทนครับ");
      setStatus("IDLE");
      return;
    }

    stopSpeaking();
    stopListening();

    const recognition = new SpeechRec();
    recognition.lang = "th-TH";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    let finalTranscript = "";

    recognition.onstart = () => {
      if (!isMountedRef.current) return;
      setStatus("LISTENING");
      setInterimText("");
    };

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += piece;
        } else {
          interim += piece;
        }
      }
      setInterimText(finalTranscript || interim);
    };

    recognition.onerror = (event) => {
      if (!isMountedRef.current) return;
      if (event.error === "not-allowed") {
        alert("กรุณากดอนุญาตการใช้ไมโครโฟนที่มุมบนของเบราว์เซอร์เพื่อคุยกับผู้ช่วยครับ");
      }
      setStatus("IDLE");
      setInterimText("");
    };

    recognition.onend = () => {
      if (!isMountedRef.current) return;
      recognitionRef.current = null;
      const textToSend = finalTranscript.trim();
      setInterimText("");
      if (textToSend) {
        sendMessageToAI(textToSend);
      } else {
        setStatus("IDLE");
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setStatus("IDLE");
    }
  }, [stopSpeaking, stopListening, sendMessageToAI]);

  const speakText = useCallback(
    (text, shouldAutoListenAfter = true) => {
      if (!text) return;
      stopSpeaking();
      stopListening();

      const mySession = speakSessionRef.current;

      const afterFinish = () => {
        if (!isMountedRef.current || speakSessionRef.current !== mySession) return;
        setStatus("IDLE");
        if (shouldAutoListenAfter && autoListenRef.current) {
          setTimeout(() => {
            if (isMountedRef.current && speakSessionRef.current === mySession) {
              startListening();
            }
          }, 350);
        }
      };

      if (!voiceEnabledRef.current) {
        afterFinish();
        return;
      }

      setStatus("SPEAKING");

      // แปลงเลขบัตรประชาชนให้อ่านทีละหลักเว้นจังหวะแบบฟอร์มบัตรก่อนส่งออกเสียง
      const speechReadyText = formatTextForThaiSpeech(text);

      const speakWithBrowser = (fallbackText) => {
        if (!isMountedRef.current || speakSessionRef.current !== mySession) return;
        if (typeof window === "undefined" || !("speechSynthesis" in window)) {
          afterFinish();
          return;
        }
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(fallbackText);
          utter.lang = "th-TH";
          utter.rate = 1.02;
          const voices = window.speechSynthesis.getVoices() || [];
          const thaiVoice = voices.find(
            (v) => v.lang && v.lang.toLowerCase().includes("th")
          );
          if (thaiVoice) utter.voice = thaiVoice;
          utter.onend = afterFinish;
          utter.onerror = afterFinish;
          utterRef.current = utter;
          window.speechSynthesis.speak(utter);
        } catch {
          afterFinish();
        }
      };

      const chunks = splitTextForTTS(speechReadyText, 150);
      if (chunks.length === 0) {
        afterFinish();
        return;
      }

      const playChunk = (index) => {
        if (!isMountedRef.current || speakSessionRef.current !== mySession) return;
        if (index >= chunks.length) {
          afterFinish();
          return;
        }

        const chunkText = chunks[index];
        const remainingText = chunks.slice(index).join(" ");
        const audio = new Audio(
          `${API_URL}/api/public/tts?text=${encodeURIComponent(chunkText)}`
        );
        audio.playbackRate = 1.08;
        audioRef.current = audio;

        audio.onended = () => {
          if (speakSessionRef.current !== mySession) return;
          playChunk(index + 1);
        };

        audio.onerror = () => {
          if (speakSessionRef.current !== mySession) return;
          audioRef.current = null;
          speakWithBrowser(remainingText);
        };

        audio.play().catch((err) => {
          if (speakSessionRef.current !== mySession) return;
          audioRef.current = null;
          if (err && err.name === "NotAllowedError") {
            setNeedTapToStartAudio(true);
            setStatus("IDLE");
          } else {
            speakWithBrowser(remainingText);
          }
        });
      };

      playChunk(0);
    },
    [stopSpeaking, stopListening, startListening]
  );

  const buildWelcomeGreetingFromRows = useCallback(
    (rows) => {
      const list = Array.isArray(rows) ? rows : [];
      const loc = locationContext || {};
      const villageText = loc.village_name
        ? `หมู่ที่ ${loc.village_no || "-"} บ้าน${loc.village_name}`
        : "หมู่บ้านของคุณ";

      const intro = `สวัสดีครับคุณ${userName} หน้านี้เป็นหน้าสำหรับจัดการข้อมูลทะเบียนประชากรและที่อยู่อาศัยของทุกคนใน${villageText} เพื่อใช้เป็นข้อมูลหลักของระบบครับ`;

      const totalHouses = list.length;

      if (totalHouses === 0) {
        return `${intro} ตอนนี้ยังไม่พบข้อมูลบ้านและประชากรในหมู่บ้านนี้ครับ แนะนำให้เริ่มเพิ่มบ้านเลขที่และข้อมูลลูกบ้านได้เลย หรือจะใช้โหมดสแกนบัตรประชาชนก็ได้ครับ วันนี้ต้องการเริ่มจากบ้านเลขที่ไหนดีครับ?`;
      }

      const totalRecorded = list.reduce(
        (sum, h) => sum + Number(h.current_count || 0),
        0
      );

      const incompleteHouses = list
        .map((h) => {
          const cur = Number(h.current_count || 0);
          const exp = Number(h.expected_member_count || 0);
          return {
            house_no: h.house_no,
            missing: Math.max(0, exp - cur),
          };
        })
        .filter((h) => h.missing > 0);

      const totalMissing = incompleteHouses.reduce((sum, h) => sum + h.missing, 0);

      if (totalMissing > 0) {
        let missingDetail = "";
        if (incompleteHouses.length === 1) {
          missingDetail = `ที่บ้านเลขที่ ${incompleteHouses[0].house_no}`;
        } else if (incompleteHouses.length <= 3) {
          missingDetail =
            "ได้แก่ " +
            incompleteHouses
              .map((h) => `บ้านเลขที่ ${h.house_no} ขาด ${h.missing} คน`)
              .join(" และ ");
        } else {
          missingDetail = `ใน ${incompleteHouses.length} บ้านเลขที่ เช่น บ้านเลขที่ ${incompleteHouses[0].house_no}`;
        }

        return `${intro} ตอนนี้พบข้อมูลในหมู่บ้านแล้ว ${totalHouses} บ้านเลขที่ มีประชากรทั้งหมด ${totalRecorded} คน และยังขาดอีก ${totalMissing} คน ${missingDetail} ครับ แนะนำให้เพิ่มข้อมูลประชากรที่ยังขาดให้ครบนะครับ สามารถพูดสั่งหรือสแกนบัตรประชาชนได้เลยครับ`;
      }

      return `${intro} ตอนนี้พบข้อมูลในหมู่บ้านทั้งหมด ${totalHouses} บ้านเลขที่ และมีประชากรทั้งหมด ${totalRecorded} คน บันทึกครบถ้วนแล้วครับ วันนี้มีลูกบ้านหรือข้อมูลที่ต้องการเพิ่มอื่นๆ หรือไม่ครับ?`;
    },
    [userName, locationContext]
  );

  const runFreshGreeting = useCallback(async () => {
    let latestRows = households;
    if (villageId) {
      try {
        const res = await fetch(`${API_URL}/api/households/${villageId}`);
        const json = await res.json();
        if (json?.success && Array.isArray(json.data)) {
          latestRows = json.data;
        }
      } catch {}
    }

    if (!isMountedRef.current) return;
    const greeting = buildWelcomeGreetingFromRows(latestRows);
    setMessages([{ role: "assistant", text: greeting }]);
    setNeedTapToStartAudio(false);
    speakText(greeting, true);
  }, [villageId, households, buildWelcomeGreetingFromRows, speakText]);

  useEffect(() => {
    if (hasGreetedRef.current) return;
    if (!locationContext?.village_name || !villageId) return;

    hasGreetedRef.current = true;
    runFreshGreeting();
  }, [locationContext, villageId, runFreshGreeting]);

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    const txt = manualInput.trim();
    setManualInput("");
    sendMessageToAI(txt);
  };

  const handleResetConversation = () => {
    stopSpeaking();
    stopListening();
    setDraftState({});
    setConfirmationCard(null);
    runFreshGreeting();
  };

  const handleMicButtonClick = () => {
    setNeedTapToStartAudio(false);
    if (status === "LISTENING") {
      stopListening();
      setStatus("IDLE");
    } else if (status === "SPEAKING") {
      stopSpeaking();
      startListening();
    } else if (status === "IDLE") {
      startListening();
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-24 right-4 z-[90] flex items-center gap-2.5 px-4 py-3 rounded-full bg-gradient-to-r from-blue-600 to-emerald-600 text-white font-extrabold text-sm shadow-2xl border-2 border-white hover:scale-105 transition-all"
      >
        <Sparkles size={18} className="animate-pulse" />
        <span>คุยกับผู้ช่วยเสียง</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-20 right-3 left-3 sm:left-auto sm:w-[410px] z-[95] bg-white rounded-3xl shadow-2xl border-2 border-blue-200 overflow-hidden flex flex-col max-h-[78vh]">
      {/* ส่วนหัว */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-emerald-900 text-white px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
            <Sparkles size={18} className="text-emerald-300" />
          </div>
          <div className="min-w-0">
            <div className="font-black text-sm flex items-center gap-1.5 truncate">
              ผู้ช่วยเสียงบ้านเรา
              <span
                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  status === "LISTENING"
                    ? "bg-rose-500 text-white animate-pulse"
                    : status === "SPEAKING"
                    ? "bg-emerald-500 text-white"
                    : status === "THINKING"
                    ? "bg-amber-500 text-slate-950"
                    : "bg-slate-700 text-slate-200"
                }`}
              >
                {status === "LISTENING"
                  ? "กำลังฟัง..."
                  : status === "SPEAKING"
                  ? "กำลังพูด..."
                  : status === "THINKING"
                  ? "กำลังประมวลผล..."
                  : "พร้อมคุย"}
              </span>
            </div>
            <div className="text-[10px] text-slate-300 truncate">
              พูดสั่งหรือสแกนบัตรประชาชนได้เลย
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onOpenIdScanner && (
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                stopListening();
                setStatus("IDLE");
                onOpenIdScanner();
              }}
              title="สแกนบัตรประชาชน"
              className="px-2 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-[11px] font-black flex items-center gap-1"
            >
              <ScanLine size={13} /> สแกนบัตร
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const next = !voiceEnabled;
              setVoiceEnabled(next);
              if (!next) stopSpeaking();
            }}
            title={voiceEnabled ? "ปิดเสียงพูด" : "เปิดเสียงพูด"}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            {voiceEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
          <button
            type="button"
            onClick={handleResetConversation}
            title="เริ่มคุยใหม่ / ตรวจสอบยอดล่าสุดอีกครั้ง"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            <RotateCcw size={15} />
          </button>
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              stopListening();
              setStatus("IDLE");
              setIsOpen(false);
            }}
            title="ย่อหน้าต่าง"
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {needTapToStartAudio && messages.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setNeedTapToStartAudio(false);
            speakText(messages[messages.length - 1].text, true);
          }}
          className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs font-extrabold text-amber-900 flex items-center justify-center gap-2 hover:bg-amber-100 transition"
        >
          <Volume2 size={16} className="text-amber-600 animate-bounce" />
          แตะตรงนี้ 1 ครั้ง เพื่อให้ผู้ช่วยเริ่มพูดทักทายและเปิดไมค์อัตโนมัติ
        </button>
      )}

      {/* พื้นที่บทสนทนา */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-slate-50 min-h-[180px] max-h-[34vh]">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-2xs ${
                m.role === "user"
                  ? "bg-blue-600 text-white rounded-br-sm font-semibold"
                  : "bg-white text-slate-800 border border-slate-200 rounded-bl-sm"
              }`}
            >
              <div>{formatCitizenIdsInDisplayText(m.text)}</div>
              {m.debug && (
                <div className="mt-1.5 p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-[10px] font-mono text-rose-800 break-all">
                  สาเหตุ: {m.debug}
                </div>
              )}
            </div>
          </div>
        ))}

        {interimText && (
          <div className="flex justify-end">
            <div className="max-w-[88%] px-3.5 py-2 rounded-2xl text-xs bg-blue-100 text-blue-900 border border-blue-300 italic">
              กำลังได้ยิน: "{interimText}"
            </div>
          </div>
        )}

        {status === "THINKING" && (
          <div className="flex justify-start">
            <div className="px-3.5 py-2 rounded-2xl text-xs bg-white border border-slate-200 text-slate-500 flex items-center gap-2">
              <Loader2 size={14} className="animate-spin text-blue-600" />
              กำลังตรวจสอบและบันทึกข้อมูล...
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* การ์ดยืนยันข้อมูล */}
      {confirmationCard && (
        <div className="mx-3 my-2 p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-400 shadow-sm space-y-2">
          <div className="font-black text-xs text-emerald-900 flex items-center gap-1.5">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span>{confirmationCard.title || "ตรวจสอบข้อมูลก่อนบันทึก"}</span>
          </div>

          {confirmationCard.warning && (
            <div className="p-2 rounded-xl bg-amber-100 border border-amber-300 text-[11px] font-bold text-amber-900 flex items-start gap-1.5">
              <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-700" />
              <span>{confirmationCard.warning}</span>
            </div>
          )}

          <div className="bg-white rounded-xl p-2.5 border border-emerald-200 space-y-1.5">
            {(confirmationCard.rows || []).map((r, i) => (
              <div key={i} className="flex justify-between gap-2 text-xs">
                <span className="text-slate-500 font-semibold shrink-0">{r.label}:</span>
                <span className="text-slate-900 font-black text-right font-mono">
                  {formatCitizenIdsInDisplayText(r.value)}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => sendMessageToAI("ใช่ บันทึกเลย")}
              className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1"
            >
              <CheckCircle2 size={14} /> ใช่ บันทึกเลย
            </button>
            <button
              type="button"
              onClick={() => sendMessageToAI("ไม่ใช่ ขอแก้ไขข้อมูล")}
              className="py-2 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 font-extrabold text-xs"
            >
              ขอแก้ไขข้อมูล
            </button>
          </div>
        </div>
      )}

      {/* แผงปุ่มไมค์ */}
      <div className="p-3 bg-white border-t border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoListen}
              onChange={(e) => setAutoListen(e.target.checked)}
              className="accent-emerald-600 w-3.5 h-3.5"
            />
            เปิดไมค์ฟังต่ออัตโนมัติ (คุยต่อเนื่อง)
          </label>

          {draftState?.active_house_no && (
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
              บ้านเลขที่ {draftState.active_house_no}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={status === "THINKING"}
          onClick={handleMicButtonClick}
          className={`relative flex items-center justify-center gap-2 px-6 py-3 rounded-full font-black text-sm text-white shadow-lg transition-all w-full ${
            status === "LISTENING"
              ? "bg-rose-600 hover:bg-rose-700 ring-4 ring-rose-200"
              : status === "SPEAKING"
              ? "bg-emerald-600 hover:bg-emerald-700"
              : status === "THINKING"
              ? "bg-amber-500 cursor-wait"
              : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {status === "LISTENING" ? (
            <>
              <MicOff size={18} className="animate-pulse" /> กำลังฟังเสียงคุณ... (แตะเพื่อหยุด)
            </>
          ) : status === "SPEAKING" ? (
            <>
              <StopCircle size={18} /> กำลังพูดอยู่ (แตะเพื่อพูดแทรก)
            </>
          ) : status === "THINKING" ? (
            <>
              <Loader2 size={18} className="animate-spin" /> กำลังคิดและบันทึกข้อมูล...
            </>
          ) : (
            <>
              <Mic size={18} /> แตะเพื่อพูดคุยกับผู้ช่วย
            </>
          )}
        </button>

        <form onSubmit={handleManualSubmit} className="flex items-center gap-1.5">
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="หรือพิมพ์ตอบตรงนี้ได้ เช่น เพิ่มบ้านเลขที่ 4 มี 4 คน..."
            className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-slate-800"
          />
          <button
            type="submit"
            disabled={status === "THINKING" || !manualInput.trim()}
            className="p-2 rounded-xl bg-slate-900 hover:bg-blue-600 disabled:opacity-40 text-white transition"
          >
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>
  );
}
