import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Store,
  Sparkles,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  ScanBarcode,
  Camera,
  ImagePlus,
  AlertTriangle,
  CheckCircle2,
  Package,
  Send,
  Loader2,
  StopCircle,
  RotateCcw,
  Trash2,
  X,
  Tag,
  Award,
  Layers,
} from "lucide-react";
import Layout from "../components/Layout";
import { uploadToR2, compressImageToBlob } from "../utils/uploadToR2";

const RAW_API = import.meta.env.VITE_API_URL || "[https://api.banrao.life](https://api.banrao.life)";
const API_URL = String(RAW_API).trim().replace(/^\[.*\]\((.*)\)$/, "$1").replace(/\/+$/, "");

function splitTextForTTS(text, maxLen = 150) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];
  const words = clean.split(" ");
  const chunks = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length <= maxLen) cur = (cur + " " + w).trim();
    else { if (cur) chunks.push(cur); cur = w; }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

export default function MerchantVoiceStudio() {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const accountId = userData.account_id || userData.id || "";
  const userName = userData.nickname || userData.first_name || "เจ้าของร้าน";

  const [myShops, setMyShops] = useState([]);
  const [selectedShopId, setSelectedShopId] = useState("");
  const [studio, setStudio] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // สแกนบาร์โค้ดสด / ถ่ายรูปฉลาก / ยิงบาร์โค้ด USB
  const [showScanner, setShowScanner] = useState(false);
  const [manualBarcode, setManualBarcode] = useState("");
  const [scanningImage, setScanningImage] = useState(false);
  const [scannedProduct, setScannedProduct] = useState(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanLoopRef = useRef(null);
  const cameraFileRef = useRef(null);
  const galleryFileRef = useRef(null);

  // สนทนากับไซรัส (Hands-Free ไม่ต้องจิ้มปุ่มหลังเริ่ม)
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [handsFree, setHandsFree] = useState(true);
  const [status, setStatus] = useState("IDLE");
  const [interimText, setInterimText] = useState("");
  const [manualInput, setManualInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [draftState, setDraftState] = useState({});
  const [needTapAudio, setNeedTapAudio] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  const audioRef = useRef(null);
  const speakSessionRef = useRef(0);
  const recognitionRef = useRef(null);
  const chatEndRef = useRef(null);
  const isMountedRef = useRef(true);
  const hasGreetedShopRef = useRef("");

  const voiceEnabledRef = useRef(voiceEnabled);
  const handsFreeRef = useRef(handsFree);
  const messagesRef = useRef(messages);
  const draftStateRef = useRef(draftState);
  const scannedProductRef = useRef(scannedProduct);

  useEffect(() => { voiceEnabledRef.current = voiceEnabled; }, [voiceEnabled]);
  useEffect(() => { handsFreeRef.current = handsFree; }, [handsFree]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { draftStateRef.current = draftState; }, [draftState]);
  useEffect(() => { scannedProductRef.current = scannedProduct; }, [scannedProduct]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, interimText]);

  const showToast = (txt) => {
    if (!txt) return;
    setToastMsg(txt);
    setTimeout(() => setToastMsg(""), 4000);
  };

  const stopSpeaking = useCallback(() => {
    speakSessionRef.current += 1;
    if (audioRef.current) {
      try { audioRef.current.pause(); audioRef.current.onended = null; audioRef.current.onerror = null; } catch {}
      audioRef.current = null;
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try { recognitionRef.current.onend = null; recognitionRef.current.stop(); } catch {}
      recognitionRef.current = null;
    }
    setInterimText("");
  }, []);

  const stopCameraScanner = useCallback(() => {
    if (scanLoopRef.current) { clearInterval(scanLoopRef.current); scanLoopRef.current = null; }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopSpeaking();
      stopListening();
      stopCameraScanner();
    };
  }, [stopSpeaking, stopListening, stopCameraScanner]);

  // โหลดร้านค้าของฉัน
  useEffect(() => {
    if (!accountId) { setLoading(false); return; }
    fetch(`${API_URL}/api/merchant-voice/my-shops?account_id=${encodeURIComponent(accountId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.items) && d.items.length > 0) {
          setMyShops(d.items);
          setSelectedShopId(d.items[0].shop_id);
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, [accountId]);

  const loadShopStudio = useCallback(async (shopId) => {
    if (!shopId) return null;
    try {
      const res = await fetch(`${API_URL}/api/merchant-voice/shop-readiness/${shopId}`);
      const json = await res.json();
      if (json.success && json.data) {
        setStudio(json.data);
        return json.data;
      }
    } catch {}
    finally { setLoading(false); }
    return null;
  }, []);

  // ส่งเสียงพูดและเปิดไมค์ฟังคำตอบต่ออัตโนมัติ (Hands-Free ไม่ต้องจิ้มปุ่ม)
  const speakAndAutoListen = useCallback((text, autoListenAfter = true) => {
    if (!text) return;
    stopSpeaking();
    stopListening();
    const mySession = speakSessionRef.current;

    const afterFinish = () => {
      if (!isMountedRef.current || speakSessionRef.current !== mySession) return;
      setStatus("IDLE");
      if (autoListenAfter && handsFreeRef.current) {
        setTimeout(() => {
          if (isMountedRef.current && speakSessionRef.current === mySession) startListening();
        }, 350);
      }
    };

    if (!voiceEnabledRef.current) { afterFinish(); return; }
    setStatus("SPEAKING");
    const chunks = splitTextForTTS(text, 150);

    const playChunk = (idx) => {
      if (!isMountedRef.current || speakSessionRef.current !== mySession) return;
      if (idx >= chunks.length) { afterFinish(); return; }
      const audio = new Audio(`${API_URL}/api/public/tts?text=${encodeURIComponent(chunks[idx])}`);
      audio.playbackRate = 1.08;
      audioRef.current = audio;
      audio.onended = () => playChunk(idx + 1);
      audio.onerror = () => afterFinish();
      audio.play().catch((err) => {
        if (err?.name === "NotAllowedError") {
          setNeedTapAudio(true);
          setStatus("IDLE");
        } else {
          afterFinish();
        }
      });
    };
    playChunk(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopSpeaking, stopListening]);

  // ส่งข้อความไปที่สมองไซรัสฝั่งร้านค้า
  const sendToMerchantCyrus = useCallback(async (spokenText, overrideScanned = null) => {
    const cleanText = String(spokenText || "").trim();
    if (!cleanText || !selectedShopId) return;

    setNeedTapAudio(false);
    stopSpeaking();
    stopListening();
    setStatus("THINKING");

    const nextHistory = [...messagesRef.current, { role: "user", text: cleanText }];
    setMessages(nextHistory);

    try {
      const res = await fetch(`${API_URL}/api/merchant-voice/assistant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop_id: selectedShopId,
          user_name: userName,
          user_message: cleanText,
          messages: nextHistory,
          draft_state: draftStateRef.current,
          scanned_product: overrideScanned || scannedProductRef.current,
        }),
      });
      const data = await res.json();
      const reply = data.reply_speech || "ขออภัยค่ะ ลองพูดอีกครั้งนะคะ";
      if (!isMountedRef.current) return;

      setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
      if (data.draft_state) setDraftState(data.draft_state);
      if (data.saved_notice) {
        showToast(data.saved_notice);
        setScannedProduct(null);
      }
      if (data.data_changed) loadShopStudio(selectedShopId);
      if (data.ui_action === "OPEN_SCANNER") setShowScanner(true);
      if (data.ui_action === "OPEN_GALLERY_UPLOAD") galleryFileRef.current?.click();

      const isBye = /พอแค่นี้|พักก่อน|หยุดฟัง|ปิดไมค์/i.test(cleanText);
      speakAndAutoListen(reply, !isBye);
    } catch {
      if (!isMountedRef.current) return;
      const errMsg = "เชื่อมต่อระบบไม่สำเร็จชั่วคราว ลองพูดอีกครั้งนะคะ";
      setMessages((prev) => [...prev, { role: "assistant", text: errMsg }]);
      speakAndAutoListen(errMsg, false);
    }
  }, [selectedShopId, userName, stopSpeaking, stopListening, loadShopStudio, speakAndAutoListen]);

  const startListening = useCallback(() => {
    const SpeechRec = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) return;
    stopSpeaking();
    stopListening();

    const rec = new SpeechRec();
    rec.lang = "th-TH";
    rec.interimResults = true;
    rec.continuous = false;
    let finalTxt = "";

    rec.onstart = () => { if (isMountedRef.current) { setStatus("LISTENING"); setInterimText(""); } };
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const piece = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalTxt += piece;
        else interim += piece;
      }
      setInterimText(finalTxt || interim);
    };
    rec.onerror = () => { if (isMountedRef.current) { setStatus("IDLE"); setInterimText(""); } };
    rec.onend = () => {
      if (!isMountedRef.current) return;
      recognitionRef.current = null;
      const toSend = finalTxt.trim();
      setInterimText("");
      if (toSend) sendToMerchantCyrus(toSend);
      else setStatus("IDLE");
    };

    recognitionRef.current = rec;
    try { rec.start(); } catch { setStatus("IDLE"); }
  }, [stopSpeaking, stopListening, sendToMerchantCyrus]);

  // สร้างคำทักทายอัจฉริยะ (เช็กความพร้อมร้าน -> ไม่ถามซ้ำสิ่งที่ครบแล้ว -> พูดจบเปิดไมค์อัตโนมัติ)
  const runShopGreeting = useCallback((snapData) => {
    if (!snapData) return;
    const { shop, readiness, low_stock_items, category_profile } = snapData;
    const parts = [`สวัสดีค่ะคุณ${userName} ไซรัสเองค่ะ พร้อมช่วยดูแลร้าน${shop.shop_name}แล้วนะคะ`];

    if (!readiness.has_story || !readiness.has_enough_photos) {
      parts.push(
        `ข้อมูลร้านและสตอรี่สำคัญมากเลยค่ะ เพราะไซรัสจะเป็นคนเอาเรื่องราวร้านและสินค้าของคุณไปเล่าชวนลูกค้าให้อยากมาอุดหนุน`
      );
      if (!readiness.has_enough_photos) {
        parts.push(
          `ตอนนี้ร้านมีภาพแล้ว ${readiness.photo_count} ภาพ แนะนำให้อัปโหลดภาพหลายมุมมองอย่างน้อย 3 ถึง 10 ภาพนะคะ`
        );
      }
      if (!readiness.has_story) {
        parts.push(
          `เรามาสร้างสตอรี่ร้านกันก่อนเลยดีไหมคะ เล่าให้ไซรัสฟังง่ายๆ ได้เลยว่า ทำไมถึงเปิดร้านนี้ เปิดมากี่ปีแล้ว และอะไรคือทีเด็ดที่ลูกค้าต้องมาร้านเรา? เดี๋ยวไซรัสช่วยเรียบเรียงและบันทึกให้ทันทีค่ะ`
        );
      } else {
        parts.push(
          `ส่วนสตอรี่ร้านมีครบเรียบร้อยแล้วค่ะ วันนี้ต้องการสแกนบาร์โค้ดเพิ่มสินค้า เพิ่มเมนู หรือปรับราคาสินค้าตัวไหนดีคะ?`
        );
      }
    } else {
      parts.push(
        `ข้อมูลภาพร้านและสตอรี่ของร้าน${shop.shop_name}ครบเรียบร้อยดีแล้วค่ะ (กลุ่ม${category_profile.label} มีสินค้าทั้งหมด ${readiness.product_count} รายการ)`
      );
      if (low_stock_items.length > 0) {
        const names = low_stock_items.slice(0, 3).map((x) => `${x.item_name} เหลือ ${x.stock_qty}`).join(", ");
        parts.push(
          `ขอแจ้งเตือนสินค้าใกล้หมดสต็อกที่ต้องสั่งเพิ่ม ${low_stock_items.length} รายการค่ะ ได้แก่ ${names} ค่ะ`
        );
      }
      parts.push(
        `วันนี้ต้องการเพิ่มสินค้าใหม่ สแกนบาร์โค้ด ปรับราคาเป็นบาทหรือเปอร์เซ็นต์ หรือเติมสต็อกสินค้าตัวไหน บอกไซรัสได้เลยค่ะ`
      );
    }

    const fullGreeting = parts.join(" ");
    setMessages([{ role: "assistant", text: fullGreeting }]);
    speakAndAutoListen(fullGreeting, true);
  }, [userName, speakAndAutoListen]);

  useEffect(() => {
    if (!selectedShopId) return;
    loadShopStudio(selectedShopId).then((snapData) => {
      if (snapData && hasGreetedShopRef.current !== selectedShopId) {
        hasGreetedShopRef.current = selectedShopId;
        runShopGreeting(snapData);
      }
    });
  }, [selectedShopId, loadShopStudio, runShopGreeting]);

  // ประมวลผลเมื่อสแกนเจอบาร์โค้ด (จากกล้องสด / เครื่องยิง / พิมพ์เอง)
  const handleBarcodeDetected = useCallback(async (rawCode) => {
    const code = String(rawCode || "").trim();
    if (!code || !selectedShopId) return;
    stopCameraScanner();
    setShowScanner(false);
    setManualBarcode("");

    try {
      const res = await fetch(
        `${API_URL}/api/merchant-voice/barcode/${encodeURIComponent(code)}?shop_id=${encodeURIComponent(selectedShopId)}`
      );
      const data = await res.json();
      if (data.existing_in_shop) {
        const ex = data.existing_in_shop;
        setScannedProduct({ ...ex, barcode: code, product_name: ex.item_name });
        const msg = `สแกนเจอบาร์โค้ด ${code} สินค้า "${ex.item_name}" มีอยู่ในร้านแล้วค่ะ ราคา ฿${ex.price} สต็อกเหลือ ${ex.stock_qty} ${ex.unit_name || "ชิ้น"} ต้องการเติมสต็อก แก้ราคา หรือตั้งส่วนลดดีคะ?`;
        setMessages((prev) => [...prev, { role: "assistant", text: msg }]);
        speakAndAutoListen(msg, true);
      } else if (data.catalog_found && data.catalog_item) {
        const cat = data.catalog_item;
        setScannedProduct(cat);
        const msg = `เจอบาร์โค้ด ${code} ในคลังกลางแล้วค่ะ คือ "${cat.product_name}" หมวด${cat.category_name || "ทั่วไป"} ต้องการตั้งขายราคาเท่าไหร่ มีสต็อกกี่ชิ้น และตั้งแจ้งเตือนเมื่อเหลือต่ำกว่ากี่ชิ้นดีคะ?`;
        setMessages((prev) => [...prev, { role: "assistant", text: msg }]);
        speakAndAutoListen(msg, true);
      } else {
        const emptyObj = { barcode: code, product_name: "" };
        setScannedProduct(emptyObj);
        const msg = `สแกนได้บาร์โค้ด ${code} แล้วค่ะ แต่ยังไม่มีชื่อในคลังกลาง รบกวนบอกชื่อสินค้า ราคาขาย และจำนวนสต็อกให้ไซรัสได้เลยนะคะ เดี๋ยวไซรัสช่วยเก็บเข้าคลังกลางให้ด้วยค่ะ`;
        setMessages((prev) => [...prev, { role: "assistant", text: msg }]);
        speakAndAutoListen(msg, true);
      }
    } catch {
      showToast("ค้นหาบาร์โค้ดไม่สำเร็จ กรุณาลองใหม่");
    }
  }, [selectedShopId, stopCameraScanner, speakAndAutoListen]);

  // เปิดกล้องสแกนบาร์โค้ดสดอัตโนมัติเมื่อเปิดหน้าต่างสแกน
  useEffect(() => {
    if (!showScanner) { stopCameraScanner(); return; }
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        if ("BarcodeDetector" in window) {
          const detector = new window.BarcodeDetector({
            formats: ["ean_13", "ean_8", "code_128", "upc_a", "upc_e", "qr_code"],
          });
          scanLoopRef.current = setInterval(async () => {
            if (!videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes && codes.length > 0 && codes[0].rawValue) {
                handleBarcodeDetected(codes[0].rawValue);
              }
            } catch {}
          }, 500);
        }
      } catch {}
    })();
    return () => { cancelled = true; stopCameraScanner(); };
  }, [showScanner, stopCameraScanner, handleBarcodeDetected]);

  // ถ่ายรูปบาร์โค้ด/ฉลากสินค้าให้ AI อ่าน (ใช้ได้ทุกเครื่องรวม iPhone)
  const handleScanImageFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selectedShopId) return;
    setScanningImage(true);
    try {
      const blob = await compressImageToBlob(file, { maxSide: 1024, quality: 0.8 });
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const res = await fetch(`${API_URL}/api/merchant-voice/scan-barcode-image`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image_base64: reader.result, shop_id: selectedShopId }),
          });
          const data = await res.json();
          setShowScanner(false);
          if (data.existing_in_shop) {
            const ex = data.existing_in_shop;
            setScannedProduct({ ...ex, product_name: ex.item_name });
            const msg = `อ่านภาพเจอสินค้า "${ex.item_name}" มีในร้านแล้วค่ะ ราคา ฿${ex.price} สต็อกเหลือ ${ex.stock_qty} ต้องการแก้ราคาหรือเติมสต็อกเท่าไหร่คะ?`;
            setMessages((prev) => [...prev, { role: "assistant", text: msg }]);
            speakAndAutoListen(msg, true);
          } else {
            const picked = data.catalog_item || data.ai_extracted || {};
            const normalized = {
              barcode: data.barcode || picked.barcode || "",
              product_name: picked.product_name || "",
              category_name: picked.category_name || picked.sub_category || "",
              default_image_url: picked.default_image_url || null,
              description: picked.description || "",
            };
            setScannedProduct(normalized);
            const msg = normalized.product_name
              ? `ไซรัสอ่านฉลากเจอแล้วค่ะ คือ "${normalized.product_name}" ${normalized.barcode ? `บาร์โค้ด ${normalized.barcode}` : ""} ต้องการตั้งราคาขายเท่าไหร่ สต็อกกี่ชิ้น และตั้งแจ้งเตือนลิมิตที่กี่ชิ้นดีคะ?`
              : `อ่านภาพแล้วแต่ยังไม่ชัดค่ะ รบกวนบอกชื่อสินค้าและราคาให้ไซรัสได้เลยนะคะ`;
            setMessages((prev) => [...prev, { role: "assistant", text: msg }]);
            speakAndAutoListen(msg, true);
          }
        } catch {
          showToast("ไม่สามารถอ่านภาพสินค้าได้ กรุณาลองใหม่");
        } finally {
          setScanningImage(false);
        }
      };
      reader.readAsDataURL(blob);
    } catch {
      setScanningImage(false);
    }
  };

  // อัปโหลดรูปร้านหลายมุมมอง (3 - 10 ภาพ)
  const handleUploadShopPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selectedShopId) return;
    setUploadingPhoto(true);
    try {
      const blob = await compressImageToBlob(file, { maxSide: 1200, quality: 0.82 });
      const url = await uploadToR2(blob, "shops/gallery", "shop-view");
      const res = await fetch(`${API_URL}/api/merchant-voice/shop-gallery/${selectedShopId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image_url: url }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      showToast("เพิ่มภาพมุมมองร้านเรียบร้อยแล้วค่ะ");
      loadShopStudio(selectedShopId);
    } catch (err) {
      alert(err.message || "อัปโหลดภาพไม่สำเร็จ");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDeleteGalleryPhoto = async (galleryId) => {
    if (!window.confirm("ลบภาพมุมมองร้านนี้?")) return;
    await fetch(`${API_URL}/api/merchant-voice/shop-gallery/${galleryId}`, { method: "DELETE" });
    loadShopStudio(selectedShopId);
  };

  const readiness = studio?.readiness;
  const shop = studio?.shop;
  const products = studio?.products || [];
  const lowStockItems = studio?.low_stock_items || [];
  const gallery = studio?.gallery || [];

  return (
    <Layout>
      <div className="max-w-5xl mx-auto px-3 sm:px-4 pt-3 pb-24 space-y-4">
        {toastMsg && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[140] px-4 py-2.5 rounded-full bg-emerald-600 text-white text-xs font-black shadow-xl flex items-center gap-1.5">
            <CheckCircle2 size={15} /> {toastMsg}
          </div>
        )}

        {/* ส่วนหัว + ตัวเลือกร้าน */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-emerald-900 text-white rounded-3xl p-4 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center shrink-0">
              <Sparkles size={24} className="text-emerald-300" />
            </div>
            <div>
              <h1 className="font-black text-base sm:text-lg">สตูดิโอร้านค้า & สแกนบาร์โค้ดด้วยเสียง (ไซรัส)</h1>
              <p className="text-[11px] text-slate-300">
                สร้างสตอรี่ร้าน/สินค้า • คลังบาร์โค้ดกลาง ({readiness?.master_catalog_count?.toLocaleString() || 0} รายการ) • สั่งแก้ราคา/สต็อก/ลิมิตด้วยเสียง
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {myShops.length > 1 && (
              <select
                value={selectedShopId}
                onChange={(e) => setSelectedShopId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-xs font-bold text-white"
              >
                {myShops.map((s) => (
                  <option key={s.shop_id} value={s.shop_id} className="text-slate-900">
                    {s.shop_name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setShowScanner(true)}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow"
            >
              <ScanBarcode size={16} /> สแกนบาร์โค้ด
            </button>
          </div>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl p-10 text-center text-slate-400 flex flex-col items-center gap-2">
            <Loader2 size={24} className="animate-spin text-emerald-600" />
            <span className="text-xs font-bold">กำลังโหลดข้อมูลร้านค้าและคลังบาร์โค้ด...</span>
          </div>
        ) : !shop ? (
          <div className="bg-white rounded-2xl p-8 text-center space-y-2 border border-slate-200">
            <Store size={32} className="mx-auto text-slate-400" />
            <div className="font-extrabold text-slate-700">ยังไม่มีร้านค้าในบัญชีนี้</div>
            <p className="text-xs text-slate-500">กรุณาขอเปิดร้านค้าในหน้าตลาดชุมชนก่อนใช้งานสตูดิโอนี้ค่ะ</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* คอลัมน์ซ้าย: ผู้ช่วยเสียงไซรัส (Hands-Free คุยถาม-ตอบอัตโนมัติ) */}
            <div className="lg:col-span-5 flex flex-col bg-white rounded-3xl border-2 border-emerald-200 shadow-md overflow-hidden">
              <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-emerald-400" />
                  <span className="font-black text-xs">ไซรัส — ผู้ช่วยเจ้าของร้าน (ถาม-ตอบอัตโนมัติ)</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => { const n = !voiceEnabled; setVoiceEnabled(n); if (!n) stopSpeaking(); }}
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                  >
                    {voiceEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => studio && runShopGreeting(studio)}
                    title="ให้ไซรัสสรุปและทักทายใหม่"
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
                  >
                    <RotateCcw size={14} />
                  </button>
                </div>
              </div>

              {needTapAudio && messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setNeedTapAudio(false);
                    speakAndAutoListen(messages[messages.length - 1].text, true);
                  }}
                  className="bg-amber-100 border-b border-amber-300 px-3 py-2 text-xs font-black text-amber-950 flex items-center justify-center gap-1.5"
                >
                  <Volume2 size={15} className="animate-bounce" /> แตะ 1 ครั้งเพื่อเริ่มคุยเสียงอัตโนมัติกับไซรัส
                </button>
              )}

              {scannedProduct && (
                <div className="mx-3 mt-2.5 p-2.5 rounded-xl bg-amber-50 border border-amber-300 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-black text-amber-900 truncate">
                      บาร์โค้ดที่กำลังคุย: {scannedProduct.barcode || "-"}
                    </div>
                    <div className="text-[11px] text-amber-800 truncate">
                      {scannedProduct.product_name || "รอตั้งชื่อสินค้า"}
                    </div>
                  </div>
                  <button type="button" onClick={() => setScannedProduct(null)} className="p-1 text-amber-700">
                    <X size={14} />
                  </button>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-slate-50 min-h-[260px] max-h-[45vh]">
                {messages.map((m, idx) => (
                  <div key={idx} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                        m.role === "user"
                          ? "bg-blue-600 text-white rounded-br-sm font-semibold"
                          : "bg-white text-slate-800 border border-slate-200 rounded-bl-sm shadow-2xs"
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))}
                {interimText && (
                  <div className="flex justify-end">
                    <div className="px-3 py-1.5 rounded-2xl text-xs bg-blue-100 text-blue-900 italic">
                      กำลังได้ยิน: "{interimText}"
                    </div>
                  </div>
                )}
                {status === "THINKING" && (
                  <div className="flex justify-start">
                    <div className="px-3 py-2 rounded-2xl text-xs bg-white border border-slate-200 text-slate-500 flex items-center gap-1.5">
                      <Loader2 size={13} className="animate-spin text-emerald-600" /> ไซรัสกำลังเรียบเรียงและบันทึก...
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <div className="p-3 bg-white border-t border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <label className="inline-flex items-center gap-1.5 font-bold text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={handsFree}
                      onChange={(e) => setHandsFree(e.target.checked)}
                      className="accent-emerald-600"
                    />
                    ถาม-ตอบต่อเนื่องอัตโนมัติ (ไม่ต้องจิ้มปุ่ม)
                  </label>
                  <span className="font-bold text-emerald-700">
                    {status === "LISTENING" ? "กำลังฟัง..." : status === "SPEAKING" ? "ไซรัสกำลังพูด" : "พร้อมคุย"}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={status === "THINKING"}
                  onClick={() => {
                    setNeedTapAudio(false);
                    if (status === "LISTENING") { stopListening(); setStatus("IDLE"); }
                    else if (status === "SPEAKING") { stopSpeaking(); startListening(); }
                    else startListening();
                  }}
                  className={`w-full py-2.5 rounded-full font-black text-xs text-white flex items-center justify-center gap-2 shadow transition ${
                    status === "LISTENING" ? "bg-rose-600 ring-4 ring-rose-200"
                    : status === "SPEAKING" ? "bg-emerald-600"
                    : status === "THINKING" ? "bg-amber-500"
                    : "bg-blue-600 hover:bg-blue-700"
                  }`}
                >
                  {status === "LISTENING" ? <><MicOff size={16} className="animate-pulse" /> กำลังฟังเสียงคุณ... (แตะหยุด)</>
                  : status === "SPEAKING" ? <><StopCircle size={16} /> ไซรัสกำลังพูด (แตะพูดแทรก)</>
                  : status === "THINKING" ? <><Loader2 size={16} className="animate-spin" /> กำลังบันทึกข้อมูล...</>
                  : <><Mic size={16} /> แตะพูดสั่งงานไซรัส</>}
                </button>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!manualInput.trim()) return;
                    const t = manualInput.trim();
                    setManualInput("");
                    sendToMerchantCyrus(t);
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="เช่น สแกนบาร์โค้ด, ลดราคาเครื่องดื่ม 10%, เติมสต็อกโค้ก 20..."
                    className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-emerald-500 outline-none"
                  />
                  <button type="submit" disabled={!manualInput.trim() || status === "THINKING"} className="p-2 rounded-xl bg-emerald-600 text-white disabled:opacity-40">
                    <Send size={15} />
                  </button>
                </form>
              </div>
            </div>

            {/* คอลัมน์ขวา: ความพร้อมร้าน (รูป 3-10 ภาพ + สตอรี่) + แจ้งเตือนลิมิต + รายการสินค้า */}
            <div className="lg:col-span-7 space-y-4">
              {/* เช็กลิสต์ความพร้อมของร้าน (รูป 3-10 ภาพ + สตอรี่ร้าน) */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-black text-sm text-slate-800 flex items-center gap-1.5">
                    <Store size={16} className="text-emerald-600" /> ความพร้อมร้าน: {shop.shop_name}
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {studio?.category_profile?.label}
                  </span>
                </div>

                {/* สตอรี่ร้านค้า */}
                <div className={`p-3 rounded-xl border text-xs ${readiness?.has_story ? "bg-emerald-50/50 border-emerald-200" : "bg-amber-50 border-amber-200"}`}>
                  <div className="font-black flex items-center justify-between">
                    <span>สตอรี่ร้านค้า (สำหรับไซรัสเล่าดึงดูดลูกค้า)</span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${readiness?.has_story ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"}`}>
                      {readiness?.has_story ? "พร้อมแล้ว" : "รอเล่าให้ไซรัสฟัง"}
                    </span>
                  </div>
                  <p className="text-slate-700 mt-1 leading-relaxed">
                    {shop.story_text || "ยังไม่มีสตอรี่ร้าน — พูดเล่าให้ไซรัสฟังได้เลยว่าทำไมถึงเปิดร้านนี้และทีเด็ดคืออะไร เดี๋ยวไซรัสแต่งและบันทึกให้ทันทีค่ะ"}
                  </p>
                </div>

                {/* ภาพร้านหลายมุมมอง (3 - 10 ภาพ) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-black text-slate-700">
                      ภาพบรรยากาศร้านหลายมุมมอง ({readiness?.photo_count || 0} / 10 ภาพ — แนะนำอย่างน้อย 3 ภาพ)
                    </div>
                    <input ref={galleryFileRef} type="file" accept="image/*" className="hidden" onChange={handleUploadShopPhoto} />
                    <button
                      type="button"
                      disabled={uploadingPhoto || (readiness?.photo_count || 0) >= 10}
                      onClick={() => galleryFileRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-[11px] font-bold flex items-center gap-1"
                    >
                      {uploadingPhoto ? <Loader2 size={13} className="animate-spin" /> : <ImagePlus size={13} />} เพิ่มภาพร้าน
                    </button>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {shop.cover_image_url && (
                      <div className="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-emerald-400 shrink-0">
                        <img src={shop.cover_image_url} alt="ปก" className="w-full h-full object-cover" />
                        <span className="absolute bottom-0 inset-x-0 bg-emerald-600/90 text-white text-[9px] text-center font-bold">ภาพหลัก</span>
                      </div>
                    )}
                    {gallery.map((g) => (
                      <div key={g.gallery_id} className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 shrink-0 group">
                        <img src={g.image_url} alt="มุมร้าน" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => handleDeleteGalleryPhoto(g.gallery_id)}
                          className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white opacity-90"
                        >
                          <Trash2 size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* แจ้งเตือนลิมิตสินค้าใกล้หมดต้องสั่งซื้อ */}
              {lowStockItems.length > 0 && (
                <div className="bg-rose-50 border border-rose-300 rounded-2xl p-3.5 space-y-2">
                  <div className="font-black text-xs text-rose-900 flex items-center gap-1.5">
                    <AlertTriangle size={15} className="text-rose-600" />
                    แจ้งเตือนสต็อกถึงลิมิตต้องสั่งซื้อ ({lowStockItems.length} รายการ)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {lowStockItems.map((it) => (
                      <button
                        key={it.item_id}
                        type="button"
                        onClick={() => sendToMerchantCyrus(`เติมสต็อก ${it.item_name} เพิ่มอีก 10 ${it.unit_name || "ชิ้น"}`)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-[11px] font-bold text-rose-800 hover:bg-rose-100"
                      >
                        {it.item_name}: เหลือ {it.stock_qty} (ลิมิต {it.min_stock_alert}) • แตะเติม +10
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* รายการสินค้าทั้งหมดของร้าน */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-black text-sm text-slate-800 flex items-center gap-1.5">
                    <Package size={16} className="text-blue-600" /> สินค้าในร้าน ({products.length} รายการ)
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(studio?.category_profile?.sub_categories || []).slice(0, 5).map((cat) => (
                      <span key={cat} className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {cat}
                      </span>
                    ))}
                  </div>
                </div>

                {products.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    ยังไม่มีสินค้า — พูดบอกไซรัส หรือกด "สแกนบาร์โค้ด" เพื่อเพิ่มสินค้าชิ้นแรกได้เลยค่ะ
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {products.map((it) => {
                      const isLow = Number(it.stock_qty) <= Number(it.min_stock_alert);
                      return (
                        <div key={it.item_id} className="p-2.5 rounded-xl border border-slate-200 flex gap-3 items-start hover:border-emerald-300 transition">
                          <img
                            src={it.image_url || "[https://placehold.co/120x120?text=Item](https://placehold.co/120x120?text=Item)"}
                            alt={it.item_name}
                            className="w-16 h-16 rounded-xl object-cover bg-slate-100 shrink-0"
                          />
                          <div className="flex-1 min-w-0 space-y-1 text-xs">
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-black text-slate-900 truncate">
                                {it.is_bundle_set && <span className="mr-1 px-1.5 py-0.5 rounded bg-violet-100 text-violet-700 text-[9px]">ชุดเซ็ต</span>}
                                {it.item_name}
                              </div>
                              <div className="font-black text-emerald-700 shrink-0">
                                ฿{Number(it.price).toLocaleString()}
                                {it.pack_price && <span className="text-[10px] text-sky-700 ml-1">(แพ็ก {it.pack_size}: ฿{it.pack_price})</span>}
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5 text-[10px]">
                              {it.sub_category && <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">{it.sub_category}</span>}
                              {it.barcode && <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-mono font-bold">BC: {it.barcode}</span>}
                              <span className={`px-1.5 py-0.5 rounded font-black ${isLow ? "bg-rose-100 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
                                สต็อก {it.stock_qty} (ลิมิต {it.min_stock_alert})
                              </span>
                              {Number(it.discount_value) > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-black flex items-center gap-0.5">
                                  <Tag size={9} /> ลด {it.discount_value}{it.discount_type === "PERCENT" ? "%" : "฿"}
                                </span>
                              )}
                              {Number(it.reward_points) > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 font-black flex items-center gap-0.5">
                                  <Award size={9} /> +{it.reward_points} แต้ม
                                </span>
                              )}
                            </div>

                            {it.product_story && (
                              <div className="text-[10.5px] text-slate-500 line-clamp-2 italic">
                                "{it.product_story}"
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal สแกนบาร์โค้ดสด / ถ่ายรูปฉลาก AI / ยิงบาร์โค้ด USB */}
      {showScanner && (
        <div className="fixed inset-0 z-[150] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <div className="font-black text-sm flex items-center gap-2">
                <ScanBarcode size={18} className="text-amber-400" /> สแกนบาร์โค้ด / ฉลากสินค้า
              </div>
              <button type="button" onClick={() => setShowScanner(false)} className="p-1 rounded-full bg-white/10">
                <X size={16} />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <div className="relative rounded-2xl overflow-hidden bg-slate-950 h-56 flex items-center justify-center">
                <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                <div className="absolute inset-6 border-2 border-amber-400/80 rounded-xl pointer-events-none" />
                <div className="absolute bottom-2 px-3 py-1 rounded-full bg-black/65 text-white text-[10px] font-bold">
                  เล็งบาร์โค้ดให้อยู่ในกรอบสีเหลือง
                </div>
              </div>

              <input ref={cameraFileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleScanImageFile} />
              <button
                type="button"
                disabled={scanningImage}
                onClick={() => cameraFileRef.current?.click()}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5"
              >
                {scanningImage ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}
                {scanningImage ? "ไซรัสกำลังอ่านฉลากสินค้า..." : "ถ่ายรูปบาร์โค้ด / ฉลากสินค้า (ใช้ได้ทุกเครื่องรวม iPhone)"}
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (manualBarcode.trim()) handleBarcodeDetected(manualBarcode.trim());
                }}
                className="flex gap-1.5 pt-1 border-t border-slate-100"
              >
                <input
                  type="text"
                  autoFocus
                  value={manualBarcode}
                  onChange={(e) => setManualBarcode(e.target.value)}
                  placeholder="หรือยิงด้วยปืนบาร์โค้ด / พิมพ์เลข 885..."
                  className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-300 font-mono font-bold"
                />
                <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-black">
                  ค้นหา
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
