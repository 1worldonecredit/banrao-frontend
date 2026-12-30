import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import TopNavbar from '../components/TopNavbar';
import BottomNavbar from '../components/BottomNavbar';
import {
  PlayCircle, Share2, Heart, MessageCircle, Eye,
  Volume2, VolumeX, Search, X, Send
} from 'lucide-react';

const RAW_API_URL = import.meta.env.VITE_API_URL || 'https://api.banrao.life';
const API_URL = String(RAW_API_URL).trim().replace(/\/+$/, '');

const formatNumber = (num) => {
  const n = Number(num || 0);
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'k';
  return String(n);
};

// การ์ดวิดีโอ/โพสต์แต่ละอันในโหมดเต็มจอ 100% (ไถขึ้น-ลงได้)
const MediaSlide = ({
  item,
  isActive,
  volume,
  isMuted,
  onLike,
  onOpenShare,
}) => {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = Math.min(1, Math.max(0, volume));
    v.muted = isMuted;
    if (isActive) {
      v.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    } else {
      v.pause();
      v.currentTime = 0;
      setIsPlaying(false);
    }
  }, [isActive, volume, isMuted]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const isVideo = String(item.media_type || '').toUpperCase() === 'VIDEO' ||
    /\.(mp4|webm|mov|m4v)(\?|$)/i.test(item.media_url || '');

  return (
    <div className="media-slide" onClick={togglePlay}>
      {isVideo ? (
        <>
          <video
            ref={videoRef}
            src={item.media_url}
            poster={item.cover_url || item.thumbnail_url || undefined}
            playsInline
            loop
            className="media-element"
          />
          {!isPlaying && (
            <div className="play-overlay">
              <PlayCircle size={56} color="white" />
            </div>
          )}
        </>
      ) : (
        <img
          src={item.media_url}
          alt={item.title || 'Post'}
          className="media-element"
        />
      )}

      {/* ข้อความทับบนภาพ (ถ้ามีจาก My Story) */}
      {item.overlay_text && (
        <div
          style={{
            position: 'absolute',
            left: `${item.text_x ?? 50}%`,
            top: `${item.text_y ?? 50}%`,
            transform: 'translate(-50%, -50%)',
            color: item.text_color || '#fff',
            fontSize: `${item.text_size || 22}px`,
            fontWeight: 800,
            textShadow: '0 2px 10px rgba(0,0,0,0.85)',
            pointerEvents: 'none',
            textAlign: 'center',
            maxWidth: '88%',
          }}
        >
          {item.overlay_text}
        </div>
      )}

      {/* ปุ่มด้านขวา (ถูกใจ / คอมเมนต์ / แชร์เข้าแชท) */}
      <div className="side-actions" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="action-btn" onClick={() => onLike(item)}>
          <Heart
            size={28}
            color={item.is_liked ? '#ef4444' : '#fff'}
            fill={item.is_liked ? '#ef4444' : 'transparent'}
          />
          <span>{formatNumber(item.likes_count)}</span>
        </button>

        <button type="button" className="action-btn" onClick={() => onOpenShare(item)}>
          <Share2 size={26} color="#fff" />
          <span>แชร์แชท</span>
        </button>

        <div className="action-btn" style={{ cursor: 'default' }}>
          <Eye size={24} color="#fff" />
          <span>{formatNumber(item.views_count)}</span>
        </div>
      </div>

      {/* ข้อมูลผู้โพสต์และหัวข้อด้านล่าง */}
      <div className="bottom-info" onClick={(e) => e.stopPropagation()}>
        <div className="author-row">
          <img
            src={item.author_image || '/profile-img.jpg'}
            alt={item.author_name || 'Member'}
            className="author-avatar"
          />
          <div>
            <div className="author-name">{item.author_name || 'สมาชิกบ้านเรา'}</div>
            {item.category && <span className="cat-badge">{item.category}</span>}
          </div>
        </div>
        {item.title && <h4 className="media-title">{item.title}</h4>}
        {item.description && <p className="media-desc">{item.description}</p>}
      </div>
    </div>
  );
};

const Media = () => {
  const navigate = useNavigate();
  const storedUser = (() => {
    try { return JSON.parse(localStorage.getItem('userData') || 'null'); } catch { return null; }
  })();
  const isLoggedIn = Boolean(storedUser && (storedUser.account_id || storedUser.id));
  const accountId = storedUser?.account_id || storedUser?.id || null;

  const [allItems, setAllItems] = useState([]);
  const [filteredItems, setFilteredItems] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // ระบบเสียง
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Modal แชร์ไปให้เพื่อนในระบบ Chat
  const [shareItem, setShareItem] = useState(null);
  const [shareTargetName, setShareTargetName] = useState('');

  const feedRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? '' : prev)), 2500);
  }, []);

  // โหลดโพสต์และวิดีโอของสมาชิกจาก api.banrao.life
  useEffect(() => {
    const fetchMedia = async () => {
      setLoading(true);
      try {
        // 1) ลองดึงฟีดรวมของระบบก่อน
        const qs = accountId ? `?account_id=${encodeURIComponent(accountId)}` : '';
        let res = await fetch(`${API_URL}/api/media/feed${qs}`, { cache: 'no-store' });
        let data = res.ok ? await res.json() : null;

        // 2) Fallback: ถ้ายังไม่ได้เปิดเส้น /api/media/feed ให้ดึงจาก My Story ของผู้ใช้
        if (!data?.success && accountId) {
          res = await fetch(`${API_URL}/api/user/stories/${accountId}`, { cache: 'no-store' });
          data = res.ok ? await res.json() : null;
        }

        const list = Array.isArray(data?.data) ? data.data : Array.isArray(data?.ads) ? data.ads : [];
        const normalized = list
          .filter((x) => !x.is_hidden && x.media_url)
          .map((x) => ({
            id: x.story_id || x.ad_id || x.id,
            title: x.title || 'เรื่องราวจากชุมชนบ้านเรา',
            description: x.description || '',
            category: x.category || x.visibility || 'ชุมชน',
            media_url: x.media_url,
            media_type: x.media_type || 'VIDEO',
            cover_url: x.cover_url || x.thumbnail_url || '',
            overlay_text: x.overlay_text || '',
            text_x: x.text_x ?? 50,
            text_y: x.text_y ?? 50,
            text_color: x.text_color || '#ffffff',
            text_size: x.text_size || 22,
            author_name: x.author_name || `${x.first_name || ''} ${x.last_name || ''}`.trim() || storedUser?.full_name || 'สมาชิกบ้านเรา',
            author_image: x.author_image || x.user_image || '/profile-img.jpg',
            likes_count: Number(x.likes_count || 0),
            views_count: Number(x.views_count || 0),
            is_liked: Boolean(x.is_liked),
          }));

        setAllItems(normalized);
        setFilteredItems(normalized);
      } catch (err) {
        console.error('Fetch media error:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchMedia();
  }, [accountId]);

  // กรองตามคำค้นหา (ชื่อ / ประเภท)
  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      setFilteredItems(allItems);
      setActiveIndex(0);
      return;
    }
    const matched = allItems.filter(
      (it) =>
        it.title.toLowerCase().includes(q) ||
        it.description.toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q) ||
        it.author_name.toLowerCase().includes(q)
    );
    setFilteredItems(matched);
    setActiveIndex(0);
  }, [searchQuery, allItems]);

  const scrollToIndex = useCallback((idx) => {
    const clamped = Math.max(0, Math.min(filteredItems.length - 1, idx));
    setActiveIndex(clamped);
    if (feedRef.current) {
      const slideH = feedRef.current.clientHeight;
      feedRef.current.scrollTo({ top: clamped * slideH, behavior: 'smooth' });
    }
  }, [filteredItems.length]);

  const handleScroll = () => {
    if (!feedRef.current) return;
    const slideH = feedRef.current.clientHeight || 1;
    const idx = Math.round(feedRef.current.scrollTop / slideH);
    if (idx !== activeIndex && idx >= 0 && idx < filteredItems.length) {
      setActiveIndex(idx);
    }
  };

  const handleLike = useCallback((item) => {
    if (!isLoggedIn) {
      showToast('กรุณาเข้าสู่ระบบก่อนกดถูกใจครับ');
      return;
    }
    const toggle = (list) =>
      list.map((it) =>
        it.id === item.id
          ? {
              ...it,
              is_liked: !it.is_liked,
              likes_count: it.is_liked ? Math.max(0, it.likes_count - 1) : it.likes_count + 1,
            }
          : it
      );
    setAllItems(toggle);
    setFilteredItems(toggle);
    showToast(item.is_liked ? 'ยกเลิกถูกใจแล้ว' : 'ถูกใจวิดีโอนี้แล้ว ❤️');
  }, [isLoggedIn, showToast]);

  const handleShareToChat = useCallback((item, targetName = '') => {
    if (!isLoggedIn) {
      showToast('กรุณาเข้าสู่ระบบก่อนแชร์เข้าแชทครับ');
      return;
    }
    const payload = {
      type: 'SHARED_MEDIA',
      media_id: item.id,
      title: item.title,
      media_url: item.media_url,
      target_name: targetName.trim(),
    };
    try {
      sessionStorage.setItem('banrao_pending_chat_share', JSON.stringify(payload));
    } catch {}
    setShareItem(null);
    setShareTargetName('');
    showToast(targetName ? `กำลังแชร์ไปให้คุณ${targetName} ในแชท...` : 'กำลังเปิดหน้าแชทเพื่อแชร์...');
    navigate(`/chat${targetName ? `?share_to=${encodeURIComponent(targetName.trim())}` : ''}`, {
      state: { sharedMedia: payload },
    });
  }, [isLoggedIn, navigate, showToast]);

  // 🎙️ รับคำสั่งเสียงจากไซรัส (cyrusMediaControl)
  useEffect(() => {
    const onVoiceControl = (e) => {
      const { action, query, targetName } = e.detail || {};
      const current = filteredItems[activeIndex];

      if (action === 'NEXT') {
        scrollToIndex(activeIndex + 1);
        showToast('เลื่อนไปวิดีโอถัดไป ⏭️');
      } else if (action === 'PREV') {
        scrollToIndex(activeIndex - 1);
        showToast('ย้อนกลับวิดีโอก่อนหน้า ⏮️');
      } else if (action === 'MUTE') {
        setIsMuted(true);
        showToast('ปิดเสียงวิดีโอแล้ว 🔇');
      } else if (action === 'UNMUTE') {
        setIsMuted(false);
        showToast('เปิดเสียงวิดีโอแล้ว 🔊');
      } else if (action === 'VOLUME_DOWN') {
        setIsMuted(false);
        setVolume((v) => {
          const next = Math.max(0.1, Number((v - 0.25).toFixed(2)));
          showToast(`ลดเสียงเหลือ ${Math.round(next * 100)}%`);
          return next;
        });
      } else if (action === 'VOLUME_UP') {
        setIsMuted(false);
        setVolume((v) => {
          const next = Math.min(1, Number((v + 0.25).toFixed(2)));
          showToast(`เพิ่มเสียงเป็น ${Math.round(next * 100)}%`);
          return next;
        });
      } else if (action === 'LIKE' && current) {
        handleLike(current);
      } else if (action === 'SEARCH') {
        setSearchQuery(query || '');
        showToast(query ? `ค้นหาวิดีโอ: ${query}` : 'แสดงวิดีโอทั้งหมด');
      } else if (action === 'SHARE_TO_CHAT' && current) {
        handleShareToChat(current, targetName || '');
      }
    };

    window.addEventListener('cyrusMediaControl', onVoiceControl);
    return () => window.removeEventListener('cyrusMediaControl', onVoiceControl);
  }, [activeIndex, filteredItems, scrollToIndex, handleLike, handleShareToChat, showToast]);

  return (
    <div className="media-app-root">
      {!isLoggedIn && <TopNavbar />}

      <div className="media-main-layout">
        {/* 🎬 โซนวิดีโอเต็มจอ 100% ไถขึ้น-ลงได้ */}
        <div className="media-viewport">
          {/* ปุ่มควบคุมเสียงมุมขวาบน */}
          <button
            type="button"
            className="mute-floating-btn"
            onClick={() => setIsMuted((m) => !m)}
            title={isMuted ? 'เปิดเสียง' : 'ปิดเสียง'}
          >
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>

          {toastMsg && <div className="voice-toast">{toastMsg}</div>}

          {loading ? (
            <div className="empty-center">กำลังโหลดวิดีโอชุมชน...</div>
          ) : filteredItems.length === 0 ? (
            <div className="empty-center">
              <div>ไม่พบวิดีโอหรือโพสต์{searchQuery ? ` "${searchQuery}"` : ''}</div>
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="reset-search-btn"
                >
                  แสดงทั้งหมด
                </button>
              )}
            </div>
          ) : (
            <div ref={feedRef} className="vertical-feed" onScroll={handleScroll}>
              {filteredItems.map((item, idx) => (
                <MediaSlide
                  key={item.id || idx}
                  item={item}
                  isActive={idx === activeIndex}
                  volume={volume}
                  isMuted={isMuted}
                  onLike={handleLike}
                  onOpenShare={(it) => setShareItem(it)}
                />
              ))}
            </div>
          )}
        </div>

        {/* 💻 โหมด Com และ Tablet: แสดง Sidebar ค้นหาและรายการวิดีโอแบบเดิม */}
        <div className="media-sidebar">
          <div className="sidebar-search">
            <Search size={16} color="#64748b" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาวิดีโอตามชื่อ หรือประเภท..."
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery('')} style={{ border: 'none', background: 'none', cursor: 'pointer' }}>
                <X size={15} color="#64748b" />
              </button>
            )}
          </div>

          <h3 className="sidebar-heading">
            <PlayCircle size={18} color="#ef4444" /> วิดีโอและโพสต์ชุมชน ({filteredItems.length})
          </h3>

          <div className="sidebar-list">
            {filteredItems.map((item, idx) => (
              <div
                key={item.id || idx}
                onClick={() => scrollToIndex(idx)}
                className={`sidebar-item ${idx === activeIndex ? 'active' : ''}`}
              >
                <div className="thumb-box">
                  <img
                    src={item.cover_url || item.media_url}
                    alt={item.title}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="sidebar-title">{item.title}</div>
                  <div className="sidebar-sub">{item.author_name}</div>
                  <div className="sidebar-stats">
                    <span><Eye size={12} /> {formatNumber(item.views_count)}</span>
                    <span><Heart size={12} /> {formatNumber(item.likes_count)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal แชร์เข้า Chat ของเรา */}
      {shareItem && (
        <div className="share-modal-backdrop" onClick={() => setShareItem(null)}>
          <div className="share-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <strong>แชร์ไปยังแชทบ้านเรา</strong>
              <button type="button" onClick={() => setShareItem(null)} style={{ border: 'none', background: 'none', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <p style={{ fontSize: '12px', color: '#475569', margin: '0 0 10px 0' }}>
              วิดีโอ: <strong>{shareItem.title}</strong>
            </p>
            <input
              type="text"
              value={shareTargetName}
              onChange={(e) => setShareTargetName(e.target.value)}
              placeholder="พิมพ์ชื่อเพื่อนที่ต้องการส่งให้ (หรือเว้นว่างเพื่อเลือกในแชท)"
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #cbd5e1', marginBottom: '12px', boxSizing: 'border-box' }}
            />
            <button
              type="button"
              onClick={() => handleShareToChat(shareItem, shareTargetName)}
              style={{ width: '100%', padding: '10px', borderRadius: '10px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            >
              <Send size={15} /> ส่งเข้าห้องแชท
            </button>
          </div>
        </div>
      )}

      {isLoggedIn && <BottomNavbar />}

      <style>{`
        .media-app-root {
          display: flex;
          flex-direction: column;
          width: 100vw;
          height: 100vh;
          height: 100dvh;
          overflow: hidden;
          background: #000;
          font-family: 'Prompt', sans-serif;
        }
        .media-main-layout {
          flex: 1;
          display: flex;
          min-height: 0;
          width: 100%;
          height: 100%;
        }
        .media-viewport {
          flex: 1;
          position: relative;
          background: #000;
          height: 100%;
          overflow: hidden;
        }
        .vertical-feed {
          width: 100%;
          height: 100%;
          overflow-y: scroll;
          scroll-snap-type: y mandatory;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
        }
        .vertical-feed::-webkit-scrollbar { display: none; }
        .media-slide {
          position: relative;
          width: 100%;
          height: 100%;
          scroll-snap-align: start;
          scroll-snap-stop: always;
          background: #000;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .media-element {
          width: 100%;
          height: 100%;
          object-fit: contain;
          background: #000;
        }
        .play-overlay {
          position: absolute;
          pointer-events: none;
          background: rgba(0,0,0,0.45);
          border-radius: 50%;
          padding: 12px;
        }
        .mute-floating-btn {
          position: absolute;
          top: 14px;
          right: 14px;
          z-index: 40;
          background: rgba(0,0,0,0.55);
          color: #fff;
          border: 1px solid rgba(255,255,255,0.3);
          border-radius: 999px;
          width: 38px;
          height: 38px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        .voice-toast {
          position: absolute;
          top: 16px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 50;
          background: rgba(15,23,42,0.88);
          color: #fff;
          padding: 8px 16px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 700;
          border: 1px solid rgba(56,189,248,0.5);
        }
        .side-actions {
          position: absolute;
          right: 14px;
          bottom: 110px;
          z-index: 30;
          display: flex;
          flex-direction: column;
          gap: 16px;
          align-items: center;
        }
        .action-btn {
          background: none;
          border: none;
          color: #fff;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 3px;
          cursor: pointer;
          font-size: 11px;
          font-weight: 700;
          text-shadow: 0 1px 4px rgba(0,0,0,0.8);
        }
        .bottom-info {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          padding: 36px 70px 84px 16px;
          background: linear-gradient(to top, rgba(0,0,0,0.88), transparent);
          color: #fff;
          z-index: 20;
        }
        .author-row { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
        .author-avatar { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; border: 1.5px solid #fff; }
        .author-name { font-size: 13px; font-weight: 800; }
        .cat-badge { font-size: 10px; background: rgba(255,255,255,0.2); padding: 2px 8px; border-radius: 999px; }
        .media-title { margin: 0 0 4px 0; font-size: 15px; font-weight: 800; }
        .media-desc { margin: 0; font-size: 12px; color: #e2e8f0; }
        .empty-center {
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          color: #94a3b8;
        }
        .reset-search-btn {
          padding: 8px 16px;
          border-radius: 999px;
          border: none;
          background: #2563eb;
          color: #fff;
          font-weight: 700;
          cursor: pointer;
        }

        /* 💻 PC & Tablet (แสดง Sidebar ด้านขวาเหมือนเดิม เต็มความสูง 100%) */
        .media-sidebar {
          width: 380px;
          background: #f8fafc;
          border-left: 1px solid #e2e8f0;
          display: flex;
          flex-direction: column;
          padding: 14px;
          overflow-y: auto;
          box-sizing: border-box;
        }
        .sidebar-search {
          display: flex;
          align-items: center;
          gap: 8px;
          background: #fff;
          border: 1px solid #cbd5e1;
          border-radius: 12px;
          padding: 8px 12px;
          margin-bottom: 12px;
        }
        .sidebar-search input {
          flex: 1;
          border: none;
          outline: none;
          font-size: 13px;
          background: transparent;
        }
        .sidebar-heading {
          margin: 0 0 12px 0;
          font-size: 15px;
          font-weight: 800;
          color: #0f172a;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .sidebar-list { display: flex; flex-direction: column; gap: 10px; padding-bottom: 70px; }
        .sidebar-item {
          display: flex;
          gap: 10px;
          padding: 8px;
          border-radius: 12px;
          background: #fff;
          border: 1.5px solid #e2e8f0;
          cursor: pointer;
        }
        .sidebar-item.active { border-color: #2563eb; background: #eff6ff; }
        .thumb-box { width: 104px; height: 66px; border-radius: 8px; overflow: hidden; background: #000; flex-shrink: 0; }
        .sidebar-title { font-size: 13px; font-weight: 700; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .sidebar-sub { font-size: 11px; color: #64748b; margin: 2px 0 4px 0; }
        .sidebar-stats { display: flex; gap: 10px; font-size: 11px; color: #64748b; }

        /* 📱 มือถือ: ซ่อน Sidebar ให้วิดีโอเต็มจอ 100% ไถขึ้นลงได้เลย */
        @media (max-width: 899px) {
          .media-sidebar { display: none; }
          .media-element { object-fit: cover; }
        }

        .share-modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.65);
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
        }
        .share-modal {
          background: #fff;
          border-radius: 16px;
          padding: 18px;
          width: 100%;
          max-width: 360px;
          color: #0f172a;
        }
      `}</style>
    </div>
  );
};

export default Media;
