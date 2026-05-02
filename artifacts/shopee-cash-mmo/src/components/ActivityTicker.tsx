import { useEffect, useRef, useState } from "react";

interface Activity {
  id: number;
  type: "link" | "cashback" | "withdraw";
  message: string;
  sub?: string;
  emoji: string;
}

interface TickerSettings {
  isEnabled: boolean;
  minDelaySec: number;
  maxDelaySec: number;
  maxPerSession: number;
}

// Fallback pool when API is unavailable
const FALLBACK_NAMES = [
  "Nguyễn V.A", "Trần T.B", "Lê M.C", "Phạm H.D", "Hoàng T.E",
  "Đặng Q.F", "Bùi T.G", "Đỗ N.H", "Ngô T.I", "Dương M.K",
  "Võ T.L", "Phan H.M", "Lý T.N", "Trương Q.P", "Vũ T.R",
];
const FALLBACK_SHOPS = [
  "Shopee · Áo thun cotton", "Shopee · Son dưỡng môi", "Lazada · Tai nghe Bluetooth",
  "Shopee · Kem chống nắng SPF50", "TikTok · Váy hoa dáng dài",
  "Shopee · Sạc dự phòng 20000mAh", "Lazada · Giày thể thao nam",
];
const FALLBACK_AMOUNTS = [9_800, 15_400, 22_000, 34_500, 45_000, 56_700, 78_000, 12_300];

let _fallbackId = 1000;
function fallbackActivity(): Activity {
  const id = ++_fallbackId;
  const name = FALLBACK_NAMES[Math.floor(Math.random() * FALLBACK_NAMES.length)];
  const roll = Math.random();
  if (roll < 0.45) {
    return { id, type: "link", emoji: "🔗", message: `${name} vừa tạo link hoàn tiền`, sub: FALLBACK_SHOPS[Math.floor(Math.random() * FALLBACK_SHOPS.length)] };
  } else if (roll < 0.85) {
    const amt = FALLBACK_AMOUNTS[Math.floor(Math.random() * FALLBACK_AMOUNTS.length)];
    return { id, type: "cashback", emoji: "💰", message: `${name} vừa nhận +${amt.toLocaleString("vi-VN")}đ`, sub: "Tiền hoàn tiền về ví" };
  } else {
    const amts = [50_000, 100_000, 200_000, 500_000];
    const amt = amts[Math.floor(Math.random() * amts.length)];
    return { id, type: "withdraw", emoji: "🏦", message: `${name} vừa rút ${amt.toLocaleString("vi-VN")}đ`, sub: "Chuyển về MoMo / Ngân hàng" };
  }
}

const COLOR_MAP = {
  link: "border-l-orange-400",
  cashback: "border-l-green-400",
  withdraw: "border-l-blue-400",
};

export function ActivityTicker() {
  const [visible, setVisible] = useState<Activity | null>(null);
  const [showing, setShowing] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countRef = useRef(0);
  const settingsRef = useRef<TickerSettings>({ isEnabled: true, minDelaySec: 8, maxDelaySec: 30, maxPerSession: 15 });
  const stoppedRef = useRef(false);

  const clearTimer = () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
  };

  const scheduleNext = () => {
    const s = settingsRef.current;
    const minMs = s.minDelaySec * 1000;
    const maxMs = s.maxDelaySec * 1000;
    const delay = 1500 + minMs + Math.random() * (maxMs - minMs);
    timerRef.current = setTimeout(showNext, delay);
  };

  const showNext = async () => {
    if (stoppedRef.current) return;
    const s = settingsRef.current;
    if (!s.isEnabled) return;
    if (s.maxPerSession > 0 && countRef.current >= s.maxPerSession) return;

    let act: Activity | null = null;
    try {
      const res = await fetch("/api/activity/next");
      if (res.status === 204) {
        // Disabled or outside active hours — try again later
        timerRef.current = setTimeout(showNext, 60_000);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        act = { id: data.id, type: data.type, message: data.message, emoji: data.emoji };
      }
    } catch {
      // Network error — fallback
    }

    if (!act) act = fallbackActivity();

    countRef.current++;
    setVisible(act);
    setShowing(true);

    timerRef.current = setTimeout(() => {
      setShowing(false);
      if (!stoppedRef.current && (s.maxPerSession <= 0 || countRef.current < s.maxPerSession)) {
        scheduleNext();
      }
    }, 4000);
  };

  useEffect(() => {
    stoppedRef.current = false;

    // Fetch settings, then start ticker
    fetch("/api/activity/settings")
      .then(r => r.ok ? r.json() : null)
      .then((data: TickerSettings | null) => {
        if (data) settingsRef.current = data;
        if (settingsRef.current.isEnabled) {
          timerRef.current = setTimeout(showNext, 2500);
        }
      })
      .catch(() => {
        timerRef.current = setTimeout(showNext, 2500);
      });

    return () => {
      stoppedRef.current = true;
      clearTimer();
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`fixed bottom-6 left-4 z-50 max-w-xs transition-all duration-500 ${
        showing ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
      }`}
    >
      <div className={`bg-white rounded-xl shadow-lg border border-gray-100 border-l-4 ${COLOR_MAP[visible.type]} px-4 py-3 flex items-start gap-3`}>
        <span className="text-xl leading-none mt-0.5">{visible.emoji}</span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-800 leading-snug">{visible.message}</p>
          {visible.sub && (
            <p className="text-xs text-gray-400 mt-0.5 truncate">{visible.sub}</p>
          )}
          <p className="text-[10px] text-gray-300 mt-1">vừa xong</p>
        </div>
        <button
          onClick={() => setShowing(false)}
          className="text-gray-300 hover:text-gray-500 transition-colors shrink-0 mt-0.5"
        >
          ×
        </button>
      </div>
    </div>
  );
}
