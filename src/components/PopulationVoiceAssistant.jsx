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

const RAW_API_URL = import.meta.env.VITE_API_URL || "[https://api.banrao.life](https://api.banrao.life)";
const API_URL = String(RAW_API_URL)
  .trim()
  .replace(/^\[.*\]\((.*)\)$/, "$1")
  .replace(/\/+$/, "");

const THAI_DIGITS = [
  "ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่",
  "ห้า", "หก", "เจ็ด", "แปด", "เก้า",
];

function digitsToThaiWords(digitStr) {
  return String(digitStr)
    .split("")
    .map((ch) => THAI_DIGITS[Number(ch)] ?? ch)
    .join(" ");
}

function formatCitizenIdsInDisplayText(text) {
  if (!text) return "";
  return String(text).replace(
    /(^|[^\d])(\d{13})(?!\d)/g,
    (_, prefix, d) =>
      `${prefix}${d.slice(0, 1)}-${d.slice(1, 5)}-${d.slice(5, 10)}-${d.slice(10, 12)}-${d.slice(12, 13)}`
  );
}

// แปลงเลขบัตรประชาชนให้อ่านทีละหลักเว้นจังหวะแบบฟอร์มบัตร (1 - 4 - 5 - 2 - 1)
function formatTextForThaiSpeech(text) {
  if (!text) return "";
  let out = String(text);

  out = out.replace(
    /(^|[^\d])(\d)[\s-](\d{4})[\s-](\d{5})[\s-](\d{2})[\s-](\d)(?!\d)/g,
    (_, prefix, g1, g2, g3, g4, g5) => {
      const sep = prefix && !/\s$/.test(prefix) ? " " : "";
      return `${prefix}${sep}${digitsToThaiWords(g1)}, ${digitsToThaiWords(g2)}, ${digitsToThaiWords(g3)}, ${digitsToThaiWords(g4)}, ${digitsToThaiWords(g5)}`;
    }
  );

  out = out.replace(/(^|[^\d])(\d{13})(?!\d)/g, (_, prefix, d) => {
    const sep = prefix && !/\s$/.test(prefix) ? " " : "";
    return `${prefix}${sep}${digitsToThaiWords(d.slice(0, 1))}, ${digitsToThaiWords(d.slice(1, 5))}, ${digitsToThaiWords(d.slice(5, 10))}, ${digitsToThaiWords(d.slice(10, 12))}, ${digitsToThaiWords(d.slice(12, 13))}`;
  });

  out = out.replace(/(^|[^\d])(\d{9,12})(?!\d)/g, (_, prefix, d) => {
    const sep = prefix && !/\s$/.test(prefix) ? " " : "";
    return `${prefix}${sep}${digitsToThaiWords(d)}`;
  });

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

function getThaiTimeGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "สวัสดีตอนเช้าค่ะ";
  if (hour >= 12 && hour < 16) return "สวัสดีตอนบ่ายค่ะ";
  if (hour >= 16 && hour < 20) return "สวัสดีตอนเย็นค่ะ";
  return "สวัสดีค่ะ";
}

function getWarmCarePhrase() {
  const phrases = [
    "วันนี้สบายดีไหมคะ ช่วงนี้อากาศเปลี่ยนแปลงบ่อย ดูแลสุขภาพด้วยนะคะ",
    "วันนี้สบายดีไหมคะ พร้อมให้ไซรัสช่วยดูแลข้อมูลหมู่บ้านหรือยังคะ",
    "วันนี้เป็นยังไงบ้างคะ สบายดีไหมคะ ไซรัสพร้อมเป็นผู้ช่วยให้เต็มที่เลยค่ะ",
  ];
  const dayIndex = new Date().getDate() % phrases.length;
  return phrases[dayIndex];
}

export default function PopulationVoiceAssistant({
  villageId,
  accountId = null,
  userName = "ผู้ใช้งาน",
  selectedHousehold,
  currentGps = null,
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
        occupancy_status: selectedHousehold.occupancy_status || "OWNER_OCCUPIED",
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
      try { window.speechSynthesis.cancel(); } catch {}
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
        const msg = "ไซรัสเปิดโหมดสแกนบัตรประชาชนให้แล้วค่ะ ถ่ายรูปบัตรได้เลยนะคะ";
        setMessages((prev) => [
          ...prev,
          { role: "user", text: cleanText },
          { role: "assistant", text: msg },
        ]);
        speakText(msg, false);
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
            account_id: accountId,
            user_name: userName,
            user_message: cleanText,
            messages: nextHistory,
            draft_state: draftStateRef.current,
            current_gps: currentGps,
          }),
        });

        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          throw new Error(`HTTP_${res.status}`);
        }

        const data = await res.json();
        const reply =
          data.reply_speech ||
          "ขออภัยค่ะ ไซรัสไม่ได้รับคำตอบ รบกวนลองพูดอีกครั้งนะคะ";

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

        const isFarewell =
          /พักแค่นี้|พอแค่นี้|หยุดก่อน|เลิกคุย|ปิดไมค์|ไม่ทำแล้ว|ไม่มีแล้ว|พักก่อน/i.test(cleanText) ||
          /พักผ่อนตามสบาย|เรียกไซรัสได้ตลอดเวลา|สวัสดีค่ะ\s*$|สวัสดีครับ\s*$/i.test(reply);

        speakText(reply, Boolean(data.success) && !isFarewell);
      } catch (err) {
        if (!isMountedRef.current) return;
        const errMsg = "ขออภัยค่ะ เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ ลองพูดใหม่อีกครั้งนะคะ";
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: errMsg, debug: err?.message || "" },
        ]);
        speakText(errMsg, false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [villageId, accountId, userName, currentGps, onDataChanged, onOpenIdScanner, stopSpeaking, stopListening]
  );

  const startListening = useCallback(() => {
    const SpeechRec =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRec) {
      alert("เบราว์เซอร์นี้ไม่รองรับการสั่งงานด้วยเสียง แนะนำใช้ Google Chrome หรือพิมพ์ในช่องด้านล่างแทนค่ะ");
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
        if (event.results[i].isFinal) finalTranscript += piece;
        else interim += piece;
      }
      setInterimText(finalTranscript || interim);
    };

    recognition.onerror = (event) => {
      if (!isMountedRef.current) return;
      if (event.error === "not-allowed") {
        alert("กรุณากดอนุญาตการใช้ไมโครโฟนที่มุมบนของเบราว์เซอร์เพื่อคุยกับไซรัสนะคะ");
      }
      setStatus("IDLE");
      setInterimText("");
    };

    recognition.onend = () => {
      if (!isMountedRef.current) return;
      recognitionRef.current = null;
      const textToSend = finalTranscript.trim();
      setInterimText("");
      if (textToSend) sendMessageToAI(textToSend);
      else setStatus("IDLE");
    };

    recognitionRef.current = recognition;
    try { recognition.start(); } catch { setStatus("IDLE"); }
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
          const thaiVoice = voices.find((v) => v.lang && v.lang.toLowerCase().includes("th"));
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
        const audio = new Audio(`${API_URL}/api/public/tts?text=${encodeURIComponent(chunkText)}`);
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

  // สร้างคำทักทายของ "ไซรัส" (ผู้ช่วยหญิง) เรียงลำดับ เป้าหมาย -> บ้าน/ประชากร -> ผู้มาอาศัยแฝง
  const buildCyrusGreeting = useCallback(
    (briefing) => {
      const village = briefing?.village || {};
      const stats = briefing?.stats || {};
      const arrivals = briefing?.floating_arrivals || [];
      const callName = briefing?.caller_info?.display_call_name || `คุณ${userName}`;

      const timeGreet = getThaiTimeGreeting();
      const carePhrase = getWarmCarePhrase();
      const villageLabel = village.village_name
        ? `หมู่ที่ ${village.village_no || "-"} บ้าน${village.village_name}`
        : "หมู่บ้านของเรา";

      const parts = [];
      parts.push(`${timeGreet} ${callName} ไซรัสเองค่ะ ${carePhrase}`);

      // ลำดับที่ 1: ตรวจสอบว่าตั้ง "เป้าหมายการลงพื้นที่" แล้วหรือยัง
      if (!stats.is_target_set) {
        parts.push(
          `ตอนนี้${villageLabel}ยังไม่ได้ตั้งเป้าหมายจำนวนบ้านและจำนวนประชากรทั้งหมดของหมู่บ้านค่ะ แนะนำให้ตั้งเป้าหมายก่อนเป็นอันดับแรกนะคะ สามารถบอกไซรัสได้เลย เช่น ตั้งเป้าบ้าน 100 หลัง ประชากร 350 คน ค่ะ`
        );
      } else if (stats.actual_houses === 0) {
        parts.push(
          `ตอนนี้ตั้งเป้าหมายของ${villageLabel}ไว้ที่ ${stats.target_houses} บ้านเลขที่ และประชากร ${stats.target_population} คน แต่ยังไม่ได้เพิ่มข้อมูลบ้านเลยค่ะ วันนี้เริ่มเพิ่มบ้านเลขที่แรกกันเลยไหมคะ?`
        );
      } else if (!stats.is_all_complete) {
        const gaps = [];
        if (stats.missing_houses_to_target > 0) {
          gaps.push(`ยังขาดอีก ${stats.missing_houses_to_target} บ้านเลขที่`);
        }
        if (stats.missing_pop_to_target > 0) {
          gaps.push(`ประชากรยังขาดจากเป้าหมายอีก ${stats.missing_pop_to_target} คน`);
        }
        if (stats.total_missing_in_houses > 0 && stats.incomplete_houses?.length > 0) {
          const firstInc = stats.incomplete_houses[0];
          gaps.push(`บ้านเลขที่ ${firstInc.house_no} ยังบันทึกไม่ครบอีก ${firstInc.missing} คน`);
        }
        parts.push(
          `สรุปข้อมูล${villageLabel}ตอนนี้มี ${stats.actual_houses} จากเป้า ${stats.target_houses} บ้านเลขที่ และประชากร ${stats.actual_population} จากเป้า ${stats.target_population} คนค่ะ ${gaps.join(" และ ")} แนะนำให้เพิ่มข้อมูลที่ยังขาดให้ครบนะคะ`
        );
      } else {
        parts.push(
          `ข้อมูล${villageLabel}ตอนนี้ครบถ้วนตามเป้าหมายแล้วค่ะ มีทั้งหมด ${stats.actual_houses} บ้านเลขที่ และประชากร ${stats.actual_population} คน เยี่ยมมากเลยค่ะ`
        );
      }

      // ลำดับที่ 3: รายงานผู้มาอาศัยแฝงใหม่ (วันนี้ / เมื่อวาน) จากบ้านเช่า / โรงแรม / รีสอร์ท
      if (arrivals.length > 0) {
        const grouped = {};
        for (const item of arrivals) {
          const key = `${item.day_label}|${item.place_type_label}|${item.house_no}`;
          if (!grouped[key]) {
            grouped[key] = {
              day: item.day_label,
              type: item.place_type_label,
              houseNo: item.house_no,
              count: 0,
            };
          }
          grouped[key].count += 1;
        }
        const summaryList = Object.values(grouped)
          .slice(0, 3)
          .map((g) => `${g.day}ที่${g.type}เลขที่ ${g.houseNo} จำนวน ${g.count} คน`)
          .join(" และ");
        parts.push(
          `อ้อ ขอรายงานผู้มาอาศัยแฝงเพิ่มเติมค่ะ มีเจ้าของที่พักบันทึกผู้เข้าพักใหม่เข้ามาในระบบ รวม ${arrivals.length} คน ได้แก่ ${summaryList}ค่ะ`
        );
      }

            // รายงานแจ้งเตือนชาวต่างชาติที่เกินกำหนดพำนัก (Overstay) หรือใกล้หมดสิทธิ์
      const stayAlerts = briefing?.stay_alerts || [];
      const overstayList = stayAlerts.filter((a) => a.stay_status?.is_overstay);
      const expiringList = stayAlerts.filter((a) => a.stay_status?.is_expiring_soon);
      if (overstayList.length > 0) {
        const firstO = overstayList[0];
        parts.push(
          `และขอแจ้งเตือนเร่งด่วนค่ะ พบชาวต่างชาติเกินกำหนดพำนัก หรือโอเวอร์สเตย์ ${overstayList.length} คน เช่น คุณ${firstO.full_name} ที่บ้านเลขที่ ${firstO.house_no} เกินกำหนดมาแล้ว ${firstO.stay_status.days_overdue} วันค่ะ`
        );
      } else if (expiringList.length > 0) {
        parts.push(
          `นอกจากนี้มีชาวต่างชาติที่สิทธิ์การพำนักใกล้หมดอายุภายใน 30 วัน จำนวน ${expiringList.length} คน สามารถดูรายชื่อที่แถบสีแดงด้านบนได้เลยนะคะ`
        );
      }


      if (stats.is_all_complete) {
        parts.push(
          `วันนี้${callName}มีลูกบ้านแจ้งเกิด ย้ายเข้า ย้ายออก หรือข้อมูลอื่นที่อยากให้ไซรัสช่วยดูแลเพิ่มเติมไหมคะ?`
        );
      } else if (stats.is_target_set) {
        parts.push(
          `วันนี้${callName}อยากเพิ่มบ้านเลขที่ใหม่ เพิ่มประชากร หรือใช้โหมดสแกนบัตรประชาชนดีคะ?`
        );
      }

      return parts.join(" ");
    },
    [userName]
  );

  const runFreshGreeting = useCallback(async () => {
    if (!villageId) return;
    try {
      const qs = accountId ? `?account_id=${encodeURIComponent(accountId)}` : "";
      const res = await fetch(`${API_URL}/api/ai/population-briefing/${villageId}${qs}`);
      const json = await res.json();
      if (!isMountedRef.current) return;

      const greeting = json?.success
        ? buildCyrusGreeting(json.data)
        : `${getThaiTimeGreeting()} คุณ${userName} ไซรัสเองค่ะ วันนี้สบายดีไหมคะ มีข้อมูลบ้านหรือประชากรอะไรให้ไซรัสช่วยดูแลดีคะ?`;

      setMessages([{ role: "assistant", text: greeting }]);
      setNeedTapToStartAudio(false);
      speakText(greeting, true);
    } catch {
      if (!isMountedRef.current) return;
      const fallback = `${getThaiTimeGreeting()} คุณ${userName} ไซรัสเองค่ะ วันนี้สบายดีไหมคะ ต้องการให้ไซรัสช่วยเพิ่มบ้านหรือประชากรส่วนไหนดีคะ?`;
      setMessages([{ role: "assistant", text: fallback }]);
      speakText(fallback, true);
    }
  }, [villageId, accountId, userName, buildCyrusGreeting, speakText]);

  useEffect(() => {
    if (hasGreetedRef.current || !villageId) return;
    hasGreetedRef.current = true;
    runFreshGreeting();
  }, [villageId, runFreshGreeting]);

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
        <span>คุยกับไซรัส (Cyrus)</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-20 right-3 left-3 sm:left-auto sm:w-[410px] z-[95] bg-white rounded-3xl shadow-2xl border-2 border-blue-200 overflow-hidden flex flex-col max-h-[76vh]">
      {/* ส่วนหัว Cyrus */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-emerald-900 text-white px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
            <Sparkles size={18} className="text-emerald-300" />
          </div>
          <div className="min-w-0">
            <div className="font-black text-sm flex items-center gap-1.5 truncate">
              ไซรัส (Cyrus)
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
                  ? "กำลังคิด..."
                  : "พร้อมคุย"}
              </span>
            </div>
            <div className="text-[10px] text-slate-300 truncate">
              ตั้งเป้า • เพิ่มบ้าน • เพิ่มประชากร • สแกนบัตร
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
            title="อัปเดตรายงานล่าสุดจากไซรัส"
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
          แตะตรงนี้ 1 ครั้ง เพื่อให้ไซรัสพูดทักทายและเปิดไมค์อัตโนมัติ
        </button>
      )}

      {/* บทสนทนา */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-slate-50 min-h-[170px] max-h-[34vh]">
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
              ไซรัสกำลังตรวจสอบและบันทึกข้อมูล...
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

      {/* แผงควบคุมไมโครโฟน */}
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
              <StopCircle size={18} /> ไซรัสกำลังพูด (แตะเพื่อพูดแทรก)
            </>
          ) : status === "THINKING" ? (
            <>
              <Loader2 size={18} className="animate-spin" /> กำลังคิดและบันทึกข้อมูล...
            </>
          ) : (
            <>
              <Mic size={18} /> แตะเพื่อพูดคุยกับไซรัส
            </>
          )}
        </button>

        <form onSubmit={handleManualSubmit} className="flex items-center gap-1.5">
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="เช่น ตั้งเป้าบ้าน 50 หลัง, เพิ่มบ้านเลขที่ 5 มี 4 คน..."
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
