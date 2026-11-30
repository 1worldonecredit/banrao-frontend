import React, { useEffect, useState, useCallback } from "react";
import {
  X,
  Heart,
  UserPlus,
  Share2,
  Star,
  MapPin,
  Clock,
  Utensils,
  Bike,
  ImagePlus,
  Send,
  Sparkles,
  Award,
  Smile,
  Check,
} from "lucide-react";
import { uploadToR2, compressImageToBlob } from "../../utils/uploadToR2";
import InAppNavigationMap from "./InAppNavigationMap";
import ShopMenuList from "./ShopMenuList";

const API_BASE = import.meta.env.VITE_API_URL || "https://api.banrao.life";

export default function ShopDetailModal({ shop, accountId, userCoords, onClose }) {
  const [tab, setTab] = useState("MENU"); // MENU | POSTS | REVIEWS | MAP
  const [detail, setDetail] = useState(null);
  const [liked, setLiked] = useState(false);
  const [followed, setFollowed] = useState(false);
  const [likeCount, setLikeCount] = useState(Number(shop?.like_count || 0));

  const [fullScreenMap, setFullScreenMap] = useState(false);
  const [followerCount, setFollowerCount] = useState(
    Number(shop?.follower_count || 0)
  );
  const [copied, setCopied] = useState(false);

  // ฟอร์มรีวิว 3 ด้าน (ความสะอาด, การบริการ, ความอร่อย)
  const [rClean, setRClean] = useState(5);
  const [rService, setRService] = useState(5);
  const [rTaste, setRTaste] = useState(5);
  const [rComment, setRComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  // ฟอร์มโพสต์กิจกรรมร้าน (เฉพาะเจ้าของร้าน)
  const [postTitle, setPostTitle] = useState("");
  const [postCaption, setPostCaption] = useState("");
  const [postFile, setPostFile] = useState(null);
  const [posting, setPosting] = useState(false);
  const [commentInputs, setCommentInputs] = useState({});

  const isOwner = accountId && shop?.owner_account_id === accountId;

  const loadDetail = useCallback(async () => {
    if (!shop?.shop_id) return;
    try {
      const res = await fetch(
        `${API_BASE}/api/shops/${shop.shop_id}/detail?account_id=${encodeURIComponent(
          accountId || ""
        )}`
      );
      const data = await res.json();
      if (data.success) {
        setDetail(data);
        setLiked(Boolean(data.liked));
        setFollowed(Boolean(data.followed));
        setLikeCount(Number(data.stats?.like_count || 0));
        setFollowerCount(Number(data.stats?.follower_count || 0));
      }
    } catch {}
  }, [shop?.shop_id, accountId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (!shop) return null;

  // กด Like หรือ ติดตามร้าน
  const toggleAction = async (type) => {
    if (!accountId) return alert("กรุณาเข้าสู่ระบบก่อนทำรายการ");
    const res = await fetch(
      `${API_BASE}/api/shops/${shop.shop_id}/toggle-interaction`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_id: accountId, type }),
      }
    );
    const d = await res.json();
    if (d.success) {
      if (type === "LIKE") {
        setLiked(d.active);
        setLikeCount(d.count);
      }
      if (type === "FOLLOW") {
        setFollowed(d.active);
        setFollowerCount(d.count);
      }
    }
  };

  // แชร์ลิงก์ร้านค้า
  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/shop?shop_id=${shop.shop_id}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: shop.shop_name, url: shareUrl });
        return;
      } catch {}
    }
    navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ส่งรีวิวและให้คะแนนดาว 3 ด้าน
  const submitReview = async (e) => {
    e.preventDefault();
    if (!accountId) return alert("กรุณาเข้าสู่ระบบก่อนรีวิว");
    setSubmittingReview(true);
    try {
      const res = await fetch(`${API_BASE}/api/shops/${shop.shop_id}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          account_id: accountId,
          rating_cleanliness: rClean,
          rating_service: rService,
          rating_taste: rTaste,
          comment: rComment,
        }),
      });
      const d = await res.json();
      if (d.success) {
        setRComment("");
        loadDetail();
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  // โพสต์รูปกิจกรรมร้านค้าขึ้น R2
  const submitPost = async (e) => {
    e.preventDefault();
    if (!postTitle.trim() || !postFile) {
      return alert("กรุณาใส่ชื่อภาพและเลือกรูปกิจกรรม");
    }
    setPosting(true);
    try {
      const blob = await compressImageToBlob(postFile, {
        maxSide: 1200,
        quality: 0.8,
      });
      const imageUrl = await uploadToR2(blob, "shops/posts", "shop-post");
      const res = await fetch(`${API_BASE}/api/shops/${shop.shop_id}/posts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author_account_id: accountId,
          title: postTitle,
          caption: postCaption,
          image_url: imageUrl,
        }),
      });
      if ((await res.json()).success) {
        setPostTitle("");
        setPostCaption("");
        setPostFile(null);
        loadDetail();
      }
    } finally {
      setPosting(false);
    }
  };

  // ส่งคอมเม้นต์ใต้โพสต์กิจกรรม
  const submitPostComment = async (postId) => {
    const txt = (commentInputs[postId] || "").trim();
    if (!accountId || !txt) return;
    const res = await fetch(`${API_BASE}/api/shops/posts/${postId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ account_id: accountId, comment_text: txt }),
    });
    if ((await res.json()).success) {
      setCommentInputs((p) => ({ ...p, [postId]: "" }));
      loadDetail();
    }
  };

  const stats = detail?.stats || {};
  const gpFee = Number(shop.delivery_fee || 10);
  const gpPerKm = Number(shop.gp_per_km || 10);

  return (
    <div className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] overflow-hidden shadow-2xl flex flex-col">
        {/* ส่วนหัวรูปปกร้าน + รูป Profile เจ้าของร้าน */}
        <div className="relative h-44 bg-slate-100 shrink-0">
          <img
            src={
              shop.cover_image_url || "https://placehold.co/600x350?text=Shop"
            }
            alt={shop.shop_name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />
          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-black/60 text-white hover:bg-black/80"
          >
            <X size={18} />
          </button>

          {/* ข้อมูลเจ้าของ + ชื่อร้านซ้อนด้านล่างภาพ */}
          <div className="absolute bottom-3 left-3 right-3 flex items-end gap-2.5 text-white">
            <img
              src={
                shop.owner_profile_image_url ||
                "https://placehold.co/100x100?text=Owner"
              }
              alt={shop.owner_name}
              className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-lg bg-white shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-[10px] font-bold">
                  {shop.shop_type_name}
                </span>
                <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-900 text-[10px] font-black">
                  <Star size={10} className="fill-slate-900" />{" "}
                  {stats.avg_overall || shop.avg_rating || "0.0"}
                </span>
              </div>
              <h3 className="font-black text-base truncate drop-shadow">
                {shop.shop_name}
              </h3>
            </div>
          </div>
        </div>

        {/* แถบปุ่ม Action: Like / ติดตาม / แชร์ + ป้ายบริการ */}
        <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => toggleAction("LIKE")}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-bold transition ${
                liked
                  ? "bg-rose-500 text-white shadow-sm"
                  : "bg-white border border-slate-200 text-slate-700"
              }`}
            >
              <Heart size={13} className={liked ? "fill-white" : ""} />{" "}
              {likeCount}
            </button>
            <button
              onClick={() => toggleAction("FOLLOW")}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-bold transition ${
                followed
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-white border border-slate-200 text-slate-700"
              }`}
            >
              <UserPlus size={13} /> {followerCount}
            </button>
            <button
              onClick={handleShare}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 text-xs font-bold"
            >
              {copied ? (
                <Check size={13} className="text-emerald-600" />
              ) : (
                <Share2 size={13} />
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-[10px] font-bold">
            {shop.has_dine_in && (
              <span className="flex items-center gap-1 px-2 py-1 rounded-full bg-amber-100 text-amber-800">
                <Utensils size={11} /> ทานที่ร้าน
              </span>
            )}
            {shop.has_delivery && (
              <span className="flex items-center gap-1 px-2 py-1 rounded-full bg-sky-100 text-sky-800">
                <Bike size={11} /> ส่ง +{gpFee}฿
              </span>
            )}
          </div>
        </div>

        {/* แท็บย่อย 4 หมวด */}
        <div className="grid grid-cols-4 border-b border-slate-200 text-[11px] font-extrabold shrink-0">
          {[
            {
              id: "MENU",
              label: "เมนู",
              icon: Utensils,
              color: "text-emerald-600 border-emerald-600",
            },
            {
              id: "POSTS",
              label: "กิจกรรม",
              icon: ImagePlus,
              color: "text-violet-600 border-violet-600",
            },
            {
              id: "REVIEWS",
              label: "รีวิว",
              icon: Star,
              color: "text-amber-600 border-amber-500",
            },
            {
              id: "MAP",
              label: "แผนที่",
              icon: MapPin,
              color: "text-sky-600 border-sky-600",
            },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`py-2.5 flex items-center justify-center gap-1 border-b-2 transition ${
                  active ? t.color : "border-transparent text-slate-400"
                }`}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>

        {/* เนื้อหาหลักเลื่อนได้ */}
        <div className="p-3.5 overflow-y-auto space-y-3 text-xs flex-1">
          {/* 1. แท็บเมนูอาหาร + ราคา + GP ส่ง */}
          {tab === "MENU" && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500 bg-slate-50 px-3 py-2 rounded-xl">
                <span className="flex items-center gap-1 font-bold text-slate-700">
                  <Clock size={13} className="text-emerald-600" />
                  {shop.operating_hours?.open_time || "08:00"} -{" "}
                  {shop.operating_hours?.close_time || "18:00"} น.
                </span>
                <span className="font-bold text-sky-700">
                  GP ส่ง {gpPerKm}฿/กม. ({shop.distance_km} กม. = +{gpFee}฿)
                </span>
              </div>

              {detail?.menu_items?.length > 0 ? (
                <div className="space-y-2">
                  {detail.menu_items.map((item) => (
                    <div
                      key={item.item_id}
                      className="flex items-center gap-2.5 p-2 rounded-xl border border-slate-100 bg-white shadow-xs"
                    >
                      <img
                        src={
                          item.image_url ||
                          "https://placehold.co/100x100?text=Menu"
                        }
                        alt={item.item_name}
                        className="w-14 h-14 rounded-lg object-cover bg-slate-100 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-extrabold text-slate-800 truncate">
                          {item.item_name}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="font-black text-emerald-700 text-sm">
                            ฿{Number(item.price).toLocaleString()}
                          </span>
                          {shop.has_delivery && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 font-bold">
                              ส่งรวม ฿
                              {(Number(item.price) + gpFee).toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-400">
                  <ShopMenuList shop={shop} />
                </div>
              )}
            </div>
          )}

          {/* 2. แท็บกิจกรรมร้าน (โพสต์รูป + คำบรรยาย + วันที่ + คอมเม้นต์ได้) */}
          {tab === "POSTS" && (
            <div className="space-y-3">
              {isOwner && (
                <form
                  onSubmit={submitPost}
                  className="p-2.5 rounded-xl bg-violet-50 border border-violet-200 space-y-2"
                >
                  <input
                    type="text"
                    placeholder="ชื่อภาพ / กิจกรรม..."
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-white text-xs"
                  />
                  <textarea
                    rows={2}
                    placeholder="คำบรรยาย..."
                    value={postCaption}
                    onChange={(e) => setPostCaption(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-white text-xs"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setPostFile(e.target.files?.[0] || null)}
                      className="text-[11px]"
                    />
                    <button
                      disabled={posting}
                      className="px-3 py-1.5 rounded-lg bg-violet-600 text-white font-bold text-xs shrink-0"
                    >
                      {posting ? "กำลังโพสต์..." : "โพสต์"}
                    </button>
                  </div>
                </form>
              )}

              {detail?.posts?.length > 0 ? (
                detail.posts.map((p) => (
                  <div
                    key={p.post_id}
                    className="rounded-2xl border border-slate-200 overflow-hidden bg-white"
                  >
                    <img
                      src={p.image_url}
                      alt={p.title}
                      className="w-full h-44 object-cover"
                    />
                    <div className="p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-slate-800">
                          {p.title}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(p.created_at).toLocaleDateString("th-TH")}
                        </span>
                      </div>
                      {p.caption && (
                        <p className="text-slate-600 text-[11px]">
                          {p.caption}
                        </p>
                      )}

                      {/* คอมเม้นต์ใต้โพสต์ */}
                      <div className="pt-1.5 border-t border-slate-100 space-y-1">
                        {(p.comments || []).map((c) => (
                          <div
                            key={c.comment_id}
                            className="bg-slate-50 px-2 py-1 rounded-lg text-[11px]"
                          >
                            <span className="font-bold text-slate-800">
                              {c.author_name || "สมาชิก"}:{" "}
                            </span>
                            <span className="text-slate-600">
                              {c.comment_text}
                            </span>
                          </div>
                        ))}
                        <div className="flex gap-1.5 pt-1">
                          <input
                            type="text"
                            placeholder="เขียนคอมเม้นต์..."
                            value={commentInputs[p.post_id] || ""}
                            onChange={(e) =>
                              setCommentInputs((prev) => ({
                                ...prev,
                                [p.post_id]: e.target.value,
                              }))
                            }
                            className="flex-1 px-2.5 py-1 rounded-full border border-slate-200 text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() => submitPostComment(p.post_id)}
                            className="p-1.5 rounded-full bg-emerald-600 text-white"
                          >
                            <Send size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-slate-400">
                  ยังไม่มีโพสต์กิจกรรม
                </div>
              )}
            </div>
          )}

          {/* 3. แท็บรีวิว & คะแนนดาว 4 ด้าน */}
          {tab === "REVIEWS" && (
            <div className="space-y-3">
              {/* สรุปดาว 4 ด้าน */}
              <div className="grid grid-cols-4 gap-1.5 text-center">
                {[
                  {
                    label: "ความสะอาด",
                    val: stats.avg_cleanliness,
                    icon: Sparkles,
                    cls: "bg-sky-50 text-sky-700",
                  },
                  {
                    label: "บริการ",
                    val: stats.avg_service,
                    icon: Smile,
                    cls: "bg-emerald-50 text-emerald-700",
                  },
                  {
                    label: "ความอร่อย",
                    val: stats.avg_taste,
                    icon: Award,
                    cls: "bg-rose-50 text-rose-700",
                  },
                  {
                    label: "เฉลี่ยรวม",
                    val: stats.avg_overall,
                    icon: Star,
                    cls: "bg-amber-50 text-amber-700",
                  },
                ].map((s) => {
                  const Icon = s.icon;
                  return (
                    <div key={s.label} className={`p-2 rounded-xl ${s.cls}`}>
                      <Icon size={14} className="mx-auto mb-0.5" />
                      <div className="font-black text-sm">{s.val || "0.0"}</div>
                      <div className="text-[9px] font-bold">{s.label}</div>
                    </div>
                  );
                })}
              </div>

              {/* ฟอร์มให้ดาว + รีวิว */}
              <form
                onSubmit={submitReview}
                className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2"
              >
                <div className="grid grid-cols-3 gap-2 text-[10px] font-bold text-slate-700">
                  {[
                    { label: "ความสะอาด", val: rClean, set: setRClean },
                    { label: "การบริการ", val: rService, set: setRService },
                    { label: "ความอร่อย", val: rTaste, set: setRTaste },
                  ].map((item) => (
                    <div key={item.label} className="text-center">
                      <div>{item.label}</div>
                      <select
                        value={item.val}
                        onChange={(e) => item.set(Number(e.target.value))}
                        className="mt-1 w-full py-1 rounded-lg border bg-white text-center font-black text-amber-600"
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>
                            ★ {n}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="เขียนรีวิวร้านนี้..."
                    value={rComment}
                    onChange={(e) => setRComment(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border bg-white text-xs"
                  />
                  <button
                    disabled={submittingReview}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold text-xs"
                  >
                    ส่งรีวิว
                  </button>
                </div>
              </form>

              {/* รายการรีวิว */}
              <div className="space-y-2">
                {(detail?.reviews || []).map((r) => (
                  <div
                    key={r.review_id}
                    className="p-2.5 rounded-xl border border-slate-100 bg-slate-50/60 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">
                        {r.reviewer_name || "สมาชิก"}
                      </span>
                      <span className="text-amber-600 font-black text-[11px]">
                        ★ {r.rating_overall}
                      </span>
                    </div>
                    {r.comment && (
                      <p className="text-slate-600 text-[11px]">{r.comment}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. แท็บแผนที่ดาวเทียมในแอป (ไม่เด้งออกนอก App) */}
          {tab === "MAP" && (
            <div className="space-y-2.5">
              <div className="rounded-2xl overflow-hidden border border-slate-200 h-64 bg-slate-100">
                <iframe
                  title="In-App Shop Satellite Map"
                  src={`https://maps.google.com/maps?q=${shop.lat},${shop.lng}&t=h&z=18&output=embed`}
                  className="w-full h-full border-0"
                  loading="lazy"
                />

              </div>
                        <button
                type="button"
                onClick={() => setFullScreenMap(true)}
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold flex items-center justify-center gap-1.5 shadow hover:bg-emerald-700"
              >
                <MapPin size={15} /> เริ่มนำทางเต็มจอในแอป (พร้อมเสียงบอกทาง)
              </button>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2">
                <MapPin
                  size={16}
                  className="text-emerald-600 shrink-0 mt-0.5"
                />
                <div>
                  <div className="font-bold text-slate-800">
                    {shop.address || "พิกัดร้านค้า"}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    ระยะห่างจากคุณ {shop.distance_km} กม. ({shop.lat},{" "}
                    {shop.lng})
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* โหมดนำทางเต็มจอในแอป (รูปรถวิ่งตาม GPS + เสียงบอกทาง + ป้ายรูปร้านบนแผนที่) */}
      {fullScreenMap && (
        <InAppNavigationMap
          shop={shop}
          userCoords={userCoords}
          onClose={() => setFullScreenMap(false)}
        />
      )}
    </div>
  );
}