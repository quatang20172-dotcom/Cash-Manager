import { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Trophy, Flame, Coins, Star, Zap, Gift, Lock, CheckCircle2, Circle, ChevronRight } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
function api(path: string) { return `${BASE}/api/gamification${path}`; }
function getToken() { return localStorage.getItem("token"); }
function authH(): Record<string, string> {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}`, "Content-Type": "application/json" } : { "Content-Type": "application/json" };
}

// Spin wheel rewards — must match API order
const SPIN_REWARDS = [
  { label: "20 xu",   color: "#f97316" },
  { label: "50 xu",   color: "#fb923c" },
  { label: "100 XP",  color: "#fbbf24" },
  { label: "100 xu",  color: "#22c55e" },
  { label: "300 XP",  color: "#3b82f6" },
  { label: "500 xu",  color: "#8b5cf6" },
  { label: "+1 Lượt", color: "#ef4444" },
];

const LEVEL_COLORS = ["#a8785c", "#9e9e9e", "#fbbf24", "#06b6d4", "#8b5cf6", "#f59e0b"];
const CHECKIN_WEEK = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

interface GamStatus {
  xp: number; coins: number; level: number; levelName: string; levelEmoji: string;
  nextLevelXp: number; progress: number; streakDays: number; maxStreak: number;
  canCheckin: boolean; spinTickets: number; totalCheckins: number;
  currentThreshold: number; nextThreshold: number;
}
interface Mission {
  id: number; title: string; description: string; category: string;
  ctaUrl?: string | null; ctaLabel?: string | null;
  instructions?: string | null; iconEmoji?: string | null;
  progress: number; targetValue: number; isCompleted: boolean; isClaimed: boolean;
  rewardXp: number; rewardCoins: number;
}
interface LeaderRow {
  rank: number; name: string; avatarUrl: string; xp: number; level: number;
  levelName: string; levelEmoji: string; streakDays: number;
}

// ── Spin Wheel SVG component ─────────────────────────────────────
function SpinWheel({ rotation, spinning }: { rotation: number; spinning: boolean }) {
  const N = SPIN_REWARDS.length;
  const segAngle = 360 / N;
  const cx = 100, cy = 100, r = 90;

  function wedge(i: number) {
    const a1 = ((i * segAngle) - 90) * Math.PI / 180;
    const a2 = (((i + 1) * segAngle) - 90) * Math.PI / 180;
    const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    const x2 = cx + r * Math.cos(a2), y2 = cy + r * Math.sin(a2);
    return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
  }

  function labelProps(i: number) {
    const mid = ((i + 0.5) * segAngle - 90) * Math.PI / 180;
    const lr = 62;
    return {
      x: (cx + lr * Math.cos(mid)).toFixed(2),
      y: (cy + lr * Math.sin(mid)).toFixed(2),
      rot: ((i + 0.5) * segAngle).toFixed(1),
    };
  }

  return (
    <div className="relative inline-block">
      {/* Pointer */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 z-10">
        <div style={{ width: 0, height: 0, borderLeft: "10px solid transparent", borderRight: "10px solid transparent", borderTop: "20px solid #1f2937" }} />
      </div>
      {/* Outer ring */}
      <div className="w-56 h-56 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 p-1.5 shadow-2xl">
        <div
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning ? "transform 4s cubic-bezier(0.17, 0.67, 0.12, 0.99)" : "none",
          }}
          className="w-full h-full"
        >
          <svg viewBox="0 0 200 200" className="w-full h-full rounded-full overflow-hidden">
            {SPIN_REWARDS.map((r, i) => (
              <path key={i} d={wedge(i)} fill={r.color} stroke="white" strokeWidth="1.5" />
            ))}
            {SPIN_REWARDS.map((r, i) => {
              const { x, y, rot } = labelProps(i);
              return (
                <text key={i} x={x} y={y} textAnchor="middle" dominantBaseline="middle"
                  fontSize="9.5" fontWeight="bold" fill="white"
                  transform={`rotate(${rot}, ${x}, ${y})`}>
                  {r.label}
                </text>
              );
            })}
            <circle cx="100" cy="100" r="14" fill="white" />
            <circle cx="100" cy="100" r="10" fill="#f97316" />
          </svg>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────
export default function Gamification() {
  const { user, isAuthenticated } = useAuth();
  const [status, setStatus] = useState<GamStatus | null>(null);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [expandedMission, setExpandedMission] = useState<number | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkinAnim, setCheckinAnim] = useState<{ xp: number; coins: number; streak: number } | null>(null);
  const [claimAnim, setClaimAnim] = useState<{ xp: number; coins: number } | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [spinResult, setSpinResult] = useState<{ label: string; color: string; xp: number; coins: number; tickets: number } | null>(null);
  const prevRotRef = useRef(0);

  const fetchStatus = useCallback(async () => {
    const res = await fetch(api("/status"), { headers: authH() });
    if (res.ok) setStatus(await res.json());
  }, []);

  const fetchMissions = useCallback(async () => {
    const res = await fetch(api("/missions"), { headers: authH() });
    if (res.ok) setMissions(await res.json());
  }, []);

  useEffect(() => {
    fetch(api("/leaderboard")).then(r => r.ok ? r.json() : []).then(setLeaderboard).catch(() => {});
    if (isAuthenticated) {
      Promise.all([fetchStatus(), fetchMissions()]).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [isAuthenticated, fetchStatus, fetchMissions]);

  async function handleCheckin() {
    const res = await fetch(api("/checkin"), { method: "POST", headers: authH() });
    const data = await res.json();
    if (res.ok) {
      setCheckinAnim({ xp: data.xpEarned, coins: data.coinsEarned, streak: data.streakDays });
      setTimeout(() => setCheckinAnim(null), 3000);
      await fetchStatus();
      await fetchMissions();
    }
  }

  async function handleClaim(missionId: number) {
    const res = await fetch(api(`/missions/${missionId}/claim`), { method: "POST", headers: authH() });
    const data = await res.json();
    if (res.ok) {
      setClaimAnim({ xp: data.xpEarned, coins: data.coinsEarned });
      setTimeout(() => setClaimAnim(null), 3000);
      await fetchStatus();
      await fetchMissions();
    }
  }

  async function handleSpin() {
    if (spinning || !status || status.spinTickets <= 0) return;
    setSpinning(true);
    setSpinResult(null);

    const res = await fetch(api("/spin"), { method: "POST", headers: authH() });
    const data = await res.json();
    if (!res.ok) { setSpinning(false); return; }

    const segAngle = 360 / SPIN_REWARDS.length;
    const segCenter = (data.segmentIndex + 0.5) * segAngle;
    const newRot = prevRotRef.current + 5 * 360 + segCenter;
    prevRotRef.current = newRot;
    setWheelRotation(newRot);

    setTimeout(async () => {
      setSpinning(false);
      setSpinResult({
        label: data.rewardLabel,
        color: data.rewardColor,
        xp: data.xp,
        coins: data.coins,
        tickets: data.spinTickets,
      });
      await fetchStatus();
      await fetchMissions();
    }, 4200);
  }

  // Build week days for check-in
  const today = new Date();
  const dow = today.getDay(); // 0=sun
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + mondayOffset + i);
    return d;
  });

  const checkinDate = status?.lastCheckinDate;
  const todayStr = today.toISOString().split("T")[0];

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* PAGE TITLE */}
      <div className="text-center pt-2">
        <h1 className="text-2xl font-extrabold text-gray-900 flex items-center justify-center gap-2">
          <Trophy className="w-6 h-6 text-orange-500" /> Nhiệm Vụ & Phần Thưởng
        </h1>
        <p className="text-sm text-gray-500 mt-1">Hoàn thành nhiệm vụ, tích XP, lên cấp và nhận thưởng mỗi ngày</p>
      </div>

      {/* NOT LOGGED IN */}
      {!isAuthenticated && (
        <div className="bg-gradient-to-br from-orange-500 to-amber-400 rounded-2xl p-6 text-white text-center shadow-lg">
          <div className="text-5xl mb-3">🎮</div>
          <h2 className="text-xl font-bold mb-2">Đăng nhập để nhận thưởng</h2>
          <p className="text-sm opacity-90 mb-4">Check-in hằng ngày, hoàn thành nhiệm vụ, quay vòng quay may mắn và leo bảng xếp hạng!</p>
          <Link href="/login">
            <button className="bg-white text-orange-600 font-bold px-6 py-2 rounded-xl hover:bg-orange-50 transition-colors">
              Đăng nhập ngay →
            </button>
          </Link>
        </div>
      )}

      {/* HERO CARD (logged in) */}
      {isAuthenticated && status && (
        <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-2xl p-5 text-white shadow-xl">
          <div className="flex items-center gap-4 mb-4">
            <div className="relative">
              <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center text-2xl font-bold border-2 border-white/20">
                {user?.name?.charAt(0).toUpperCase() || "U"}
              </div>
              <div className="absolute -bottom-1 -right-1 rounded-full px-1.5 py-0.5 text-[10px] font-black shadow-lg"
                style={{ background: LEVEL_COLORS[Math.min(status.level - 1, LEVEL_COLORS.length - 1)] }}>
                {status.levelEmoji} {status.level}
              </div>
            </div>
            <div className="flex-1">
              <div className="font-bold text-lg leading-tight">{user?.name}</div>
              <div className="text-sm text-white/70">{status.levelEmoji} {status.levelName} · {status.xp.toLocaleString()} XP</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-white/60">Xu</div>
              <div className="text-xl font-black text-yellow-300">🪙 {status.coins.toLocaleString()}</div>
            </div>
          </div>

          {/* XP Progress bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-white/60">
              <span>Level {status.level}</span>
              <span>{status.nextLevelXp > 0 ? `Còn ${status.nextLevelXp.toLocaleString()} XP → Level ${status.level + 1}` : "🏆 MAX LEVEL"}</span>
            </div>
            <div className="h-2.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-orange-400 to-amber-300 rounded-full transition-all duration-700"
                style={{ width: `${status.progress}%` }}
              />
            </div>
          </div>

          {/* Stats row */}
          <div className="flex gap-4 mt-4 text-center">
            <div className="flex-1 bg-white/5 rounded-xl p-2.5">
              <Flame className="w-4 h-4 text-orange-400 mx-auto mb-0.5" />
              <div className="text-lg font-black">{status.streakDays}</div>
              <div className="text-[10px] text-white/50">Ngày liên tiếp</div>
            </div>
            <div className="flex-1 bg-white/5 rounded-xl p-2.5">
              <Trophy className="w-4 h-4 text-yellow-400 mx-auto mb-0.5" />
              <div className="text-lg font-black">{status.maxStreak}</div>
              <div className="text-[10px] text-white/50">Streak cao nhất</div>
            </div>
            <div className="flex-1 bg-white/5 rounded-xl p-2.5">
              <Star className="w-4 h-4 text-blue-400 mx-auto mb-0.5" />
              <div className="text-lg font-black">{status.totalCheckins}</div>
              <div className="text-[10px] text-white/50">Tổng check-in</div>
            </div>
            <div className="flex-1 bg-white/5 rounded-xl p-2.5">
              <Gift className="w-4 h-4 text-purple-400 mx-auto mb-0.5" />
              <div className="text-lg font-black">{status.spinTickets}</div>
              <div className="text-[10px] text-white/50">Lượt quay</div>
            </div>
          </div>
        </div>
      )}

      {/* 2-COLUMN ROW: Check-in + Missions */}
      {isAuthenticated && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* CHECK-IN CARD */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-gray-800 flex items-center gap-2">
                <Flame className="w-4 h-4 text-orange-500" /> Check-in hằng ngày
              </h2>
              {status && (
                <span className="text-xs bg-orange-50 text-orange-600 font-bold px-2 py-0.5 rounded-full">
                  🔥 {status.streakDays} ngày
                </span>
              )}
            </div>

            {/* Week grid */}
            <div className="grid grid-cols-7 gap-1 mb-4">
              {weekDays.map((d, i) => {
                const ds = d.toISOString().split("T")[0];
                const isToday = ds === todayStr;
                const isChecked = checkinDate && ds <= checkinDate && ds >= checkinDate.slice(0, 10);
                // Simpler: checked if ds <= today's checkin date (same week logic)
                const isPast = ds < todayStr;
                const checked = ds === checkinDate || (isPast && checkinDate && checkinDate >= ds);
                // Actually: a day is "checked" if it equals lastCheckinDate, or if it's before today and within streak
                // Simplified: just highlight today if checkedIn, mark past days gray
                const isCheckedIn = ds === checkinDate;
                return (
                  <div key={i} className="flex flex-col items-center gap-1">
                    <span className="text-[10px] text-gray-400 font-medium">{CHECKIN_WEEK[i]}</span>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      isCheckedIn
                        ? "bg-orange-500 text-white shadow-md shadow-orange-200"
                        : isToday && status?.canCheckin
                        ? "bg-orange-50 text-orange-400 border-2 border-orange-200 border-dashed"
                        : "bg-gray-50 text-gray-400"
                    }`}>
                      {isCheckedIn ? "✓" : d.getDate()}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Streak rewards guide */}
            <div className="flex justify-between text-[10px] text-gray-400 mb-4 px-1">
              <span>3 ngày: 🪙30</span>
              <span>7 ngày: 🪙70</span>
              <span>14 ngày: 🪙100</span>
              <span>30 ngày: 🪙200</span>
            </div>

            {/* Check-in button */}
            {status?.canCheckin ? (
              <button
                onClick={handleCheckin}
                className="w-full py-3 bg-gradient-to-r from-orange-500 to-amber-400 text-white font-bold rounded-xl hover:opacity-90 transition-opacity shadow-md shadow-orange-200"
              >
                ✅ Check-in ngay! (+50 XP)
              </button>
            ) : (
              <div className="w-full py-3 bg-gray-50 text-gray-400 font-semibold rounded-xl text-center text-sm">
                ✓ Đã check-in hôm nay
              </div>
            )}

            {checkinAnim && (
              <div className="mt-3 text-center text-sm font-bold text-green-600 animate-bounce">
                🎉 +{checkinAnim.xp} XP, +{checkinAnim.coins} xu • {checkinAnim.streak} ngày liên tiếp!
              </div>
            )}
          </div>

          {/* MISSIONS CARD */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <h2 className="font-bold text-gray-800 flex items-center gap-2 mb-4">
              <Zap className="w-4 h-4 text-yellow-500" /> Nhiệm vụ hôm nay
            </h2>
            {missions.length === 0 ? (
              <div className="text-center text-gray-400 py-8 text-sm">Đang tải nhiệm vụ...</div>
            ) : (
              <div className="space-y-3">
                {missions.map(m => {
                  const pct = Math.min(100, Math.round(m.progress / m.targetValue * 100));
                  const catEmoji: Record<string, string> = {
                    link: "🔗", checkin: "📅", spin: "🎡", cashback: "💰",
                    share: "📣", promo: "📢", custom: "🎯",
                  };
                  const icon = m.iconEmoji || catEmoji[m.category] || "🎯";
                  const expanded = expandedMission === m.id;
                  const hasDetails = !!(m.instructions || m.ctaUrl);
                  return (
                    <div key={m.id} className={`rounded-xl border p-3 transition-all ${m.isClaimed ? "opacity-60 bg-gray-50" : m.isCompleted ? "border-green-200 bg-green-50" : "border-gray-100 bg-white"}`}>
                      <div className="flex items-start gap-3">
                        <span className="text-xl">{icon}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-gray-800 leading-tight">{m.title}</span>
                            <span className="text-[10px] text-gray-400 shrink-0">
                              ⭐{m.rewardXp} 🪙{m.rewardCoins}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">{m.description}</p>
                          {m.targetValue > 1 && (
                            <div className="mt-1.5">
                              <div className="flex justify-between text-[10px] text-gray-400 mb-0.5">
                                <span>{m.progress}/{m.targetValue}</span>
                                <span>{pct}%</span>
                              </div>
                              <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full bg-orange-400 rounded-full transition-all" style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                          )}
                          {hasDetails && (
                            <button
                              type="button"
                              onClick={() => setExpandedMission(expanded ? null : m.id)}
                              className="mt-1.5 text-[11px] text-orange-600 hover:text-orange-700 font-semibold inline-flex items-center gap-0.5"
                            >
                              {expanded ? "▲ Ẩn hướng dẫn" : "▼ Xem hướng dẫn"}
                            </button>
                          )}
                        </div>
                        <div className="shrink-0">
                          {m.isClaimed ? (
                            <CheckCircle2 className="w-5 h-5 text-green-500" />
                          ) : m.isCompleted ? (
                            <button
                              onClick={() => handleClaim(m.id)}
                              className="text-xs bg-green-500 text-white font-bold px-2.5 py-1 rounded-lg hover:bg-green-600 transition-colors"
                            >
                              Nhận!
                            </button>
                          ) : (
                            <Circle className="w-5 h-5 text-gray-300" />
                          )}
                        </div>
                      </div>

                      {expanded && hasDetails && (
                        <div className="mt-3 pt-3 border-t border-dashed border-gray-200 pl-9 space-y-2">
                          {m.instructions && (
                            <div className="text-xs text-gray-700 bg-orange-50/60 rounded-lg p-2.5 whitespace-pre-wrap leading-relaxed">
                              {m.instructions}
                            </div>
                          )}
                          {m.ctaUrl && (
                            <a
                              href={m.ctaUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 text-white text-xs font-bold hover:bg-orange-600 transition-colors"
                            >
                              {m.ctaLabel || "Mở liên kết"} ↗
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {claimAnim && (
              <div className="mt-3 text-center text-sm font-bold text-orange-600 animate-bounce">
                🎁 +{claimAnim.xp} XP, +{claimAnim.coins} xu nhận về ví!
              </div>
            )}
          </div>
        </div>
      )}

      {/* SPIN WHEEL */}
      {isAuthenticated && status && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-bold text-gray-800 flex items-center gap-2">
              <Gift className="w-5 h-5 text-purple-500" /> Vòng quay may mắn
            </h2>
            <span className="text-sm bg-purple-50 text-purple-700 font-bold px-3 py-1 rounded-full">
              🎫 {status.spinTickets} lượt quay
            </span>
          </div>

          <div className="flex flex-col md:flex-row items-center gap-8">
            {/* Wheel */}
            <div className="flex flex-col items-center gap-4">
              <SpinWheel rotation={wheelRotation} spinning={spinning} />
              {status.spinTickets > 0 ? (
                <button
                  onClick={handleSpin}
                  disabled={spinning}
                  className="px-8 py-3 bg-gradient-to-r from-purple-600 to-purple-500 text-white font-black rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 shadow-lg shadow-purple-200 text-base"
                >
                  {spinning ? "🌀 Đang quay..." : "🎡 QUAY NGAY!"}
                </button>
              ) : (
                <div className="text-center text-sm text-gray-400 bg-gray-50 rounded-xl px-5 py-3">
                  Hết lượt quay.<br />
                  <span className="text-orange-500 font-semibold">Hoàn thành nhiệm vụ để nhận thêm!</span>
                </div>
              )}
            </div>

            {/* Result + prizes list */}
            <div className="flex-1 space-y-3">
              {spinResult ? (
                <div
                  className="rounded-2xl p-5 text-white text-center shadow-lg"
                  style={{ background: spinResult.color }}
                >
                  <div className="text-4xl mb-2">🎉</div>
                  <div className="text-2xl font-black">{spinResult.label}</div>
                  <div className="text-sm opacity-80 mt-1">Đã cộng vào tài khoản!</div>
                  <div className="flex justify-center gap-4 mt-3 text-sm font-bold">
                    <span>⭐ {spinResult.xp.toLocaleString()} XP</span>
                    <span>🪙 {spinResult.coins.toLocaleString()} xu</span>
                  </div>
                </div>
              ) : (
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-3">Phần thưởng có thể nhận</p>
                  <div className="grid grid-cols-2 gap-2">
                    {SPIN_REWARDS.map((r, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm">
                        <div className="w-3 h-3 rounded-full shrink-0" style={{ background: r.color }} />
                        <span className="text-gray-700">{r.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <p className="text-xs text-gray-400 text-center">
                Nhận thêm lượt quay bằng cách check-in hằng ngày hoặc hoàn thành nhiệm vụ
              </p>
            </div>
          </div>
        </div>
      )}

      {/* LEADERBOARD */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-50 flex items-center justify-between">
          <h2 className="font-bold text-gray-800 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-yellow-500" /> Bảng xếp hạng XP
          </h2>
          <span className="text-xs text-gray-400">Top thành viên nhiều XP nhất</span>
        </div>
        {leaderboard.length === 0 ? (
          <div className="py-12 text-center text-gray-400">
            <Trophy className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">Chưa có ai. Hãy là người đầu tiên!</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {leaderboard.map(row => (
              <div key={row.rank} className={`px-5 py-3 flex items-center gap-4 ${row.rank <= 3 ? "bg-amber-50/50" : ""}`}>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-black ${
                  row.rank === 1 ? "bg-yellow-400 text-white" :
                  row.rank === 2 ? "bg-gray-300 text-white" :
                  row.rank === 3 ? "bg-amber-600 text-white" :
                  "bg-gray-100 text-gray-500"
                }`}>
                  {row.rank <= 3 ? ["🥇", "🥈", "🥉"][row.rank - 1] : row.rank}
                </div>
                <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center font-bold text-orange-600 text-sm">
                  {row.name?.charAt(0).toUpperCase() || "?"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-gray-800 truncate">{row.name}</div>
                  <div className="text-[10px] text-gray-400">{row.levelEmoji} {row.levelName} · 🔥 {row.streakDays} ngày</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-black text-orange-600">⭐ {row.xp.toLocaleString()}</div>
                  <div className="text-[10px] text-gray-400">XP</div>
                </div>
              </div>
            ))}
          </div>
        )}
        {!isAuthenticated && (
          <div className="px-5 py-4 bg-orange-50 border-t border-orange-100 text-center">
            <Link href="/login">
              <span className="text-sm text-orange-600 font-semibold cursor-pointer hover:underline">
                Đăng nhập để tham gia bảng xếp hạng →
              </span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
