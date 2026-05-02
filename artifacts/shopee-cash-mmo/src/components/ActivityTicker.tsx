import { useEffect, useState, useRef } from "react";

interface Activity {
  id: number;
  type: "link" | "cashback" | "withdraw";
  message: string;
  sub?: string;
  emoji: string;
}

// Simulated Vietnamese activity pool for social proof
const POOL_NAMES = [
  "Nguyễn V.A", "Trần T.B", "Lê M.C", "Phạm H.D", "Hoàng T.E",
  "Đặng Q.F", "Bùi T.G", "Đỗ N.H", "Ngô T.I", "Dương M.K",
  "Võ T.L", "Phan H.M", "Lý T.N", "Trương Q.P", "Đinh T.Q",
  "Vũ T.R", "Hà M.S", "Cao T.T", "Mai Q.U", "Tô T.V",
];

const POOL_SHOPS = [
  "Shopee · Áo thun cotton", "Shopee · Son dưỡng môi", "Lazada · Tai nghe Bluetooth",
  "Shopee · Kem chống nắng SPF50", "TikTok · Váy hoa dáng dài",
  "Shopee · Sạc dự phòng 20000mAh", "Lazada · Giày thể thao nam",
  "Shopee · Mặt nạ dưỡng da", "TikTok · Bình nước giữ nhiệt",
  "Shopee · Đồng hồ thông minh",
];

const CASHBACK_AMOUNTS = [9_800, 15_400, 22_000, 34_500, 45_000, 56_700, 78_000, 12_300, 28_000, 67_500];

function formatVND(n: number) {
  return n.toLocaleString("vi-VN") + "đ";
}

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

let _idCounter = 0;
function generateActivity(): Activity {
  const id = ++_idCounter;
  const roll = Math.random();
  const name = randomItem(POOL_NAMES);
  if (roll < 0.45) {
    return {
      id, type: "link", emoji: "🔗",
      message: `${name} vừa tạo link hoàn tiền`,
      sub: randomItem(POOL_SHOPS),
    };
  } else if (roll < 0.85) {
    const amt = randomItem(CASHBACK_AMOUNTS);
    return {
      id, type: "cashback", emoji: "💰",
      message: `${name} vừa nhận +${formatVND(amt)}`,
      sub: "Tiền hoàn tiền về ví",
    };
  } else {
    const amt = [50_000, 100_000, 200_000, 500_000][Math.floor(Math.random() * 4)];
    return {
      id, type: "withdraw", emoji: "🏦",
      message: `${name} vừa rút ${formatVND(amt)}`,
      sub: "Chuyển về MoMo / Ngân hàng",
    };
  }
}

export function ActivityTicker() {
  const [visible, setVisible] = useState<Activity | null>(null);
  const [showing, setShowing] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNext = () => {
    const act = generateActivity();
    setVisible(act);
    setShowing(true);

    // Hide after 4s
    timerRef.current = setTimeout(() => {
      setShowing(false);
      // Schedule next after 1.5s (transition out) + random delay
      timerRef.current = setTimeout(showNext, 1500 + Math.random() * 3500);
    }, 4000);
  };

  useEffect(() => {
    // First show after 2s
    timerRef.current = setTimeout(showNext, 2000);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  if (!visible) return null;

  const colorMap = {
    link: "border-l-orange-400",
    cashback: "border-l-green-400",
    withdraw: "border-l-blue-400",
  };

  return (
    <div
      className={`fixed bottom-6 left-4 z-50 max-w-xs transition-all duration-500 ${
        showing ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
      }`}
    >
      <div className={`bg-white rounded-xl shadow-lg border border-gray-100 border-l-4 ${colorMap[visible.type]} px-4 py-3 flex items-start gap-3`}>
        <span className="text-xl leading-none mt-0.5">{visible.emoji}</span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-800 leading-snug">{visible.message}</p>
          {visible.sub && (
            <p className="text-xs text-gray-400 mt-0.5 truncate">{visible.sub}</p>
          )}
        </div>
      </div>
    </div>
  );
}
