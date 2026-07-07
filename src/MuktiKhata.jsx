import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, LineChart, Line
} from "recharts";
import {
  Home, Landmark, Receipt, TrendingUp, PiggyBank, Plus, X, ChevronUp, ChevronDown,
  ChevronLeft, ChevronRight, Pencil, Trash2, AlertTriangle, Flame, Target, Sparkles,
  Wallet, Check, ArrowUpDown, Info, FileText, Download, Copy, Shield, Lock, Sun, Moon,
  Settings as SettingsIcon, Banknote
} from "lucide-react";

const BN_MONTHS = ["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"];

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function shiftMonth(key, delta) {
  let [y, m] = key.split("-").map(Number);
  m += delta;
  while (m > 12) { m -= 12; y += 1; }
  while (m < 1) { m += 12; y -= 1; }
  return `${y}-${String(m).padStart(2, "0")}`;
}
function monthLabel(key) {
  const [y, m] = key.split("-").map(Number);
  return `${BN_MONTHS[m - 1]} ${y}`;
}
function shortLabel(key) {
  const [y, m] = key.split("-").map(Number);
  return `${BN_MONTHS[m - 1].slice(0, 3)} ${String(y).slice(2)}`;
}
function money(n) {
  const num = Number(n) || 0;
  return "৳" + Math.round(num).toLocaleString("en-IN");
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
function monthsBetween(a, b) {
  const [ay, am] = a.split("-").map(Number);
  const [by, bm] = b.split("-").map(Number);
  return (by - ay) * 12 + (bm - am);
}

const EMPTY_STATE = {
  loans: [], payments: [], extras: [],
  receivables: [], receivablePayments: [], receivableExtras: [],
  incomes: [], savings: [],
  miscEntries: [], reconciliations: [],
  plans: {},
  cash: { startingBalance: 0, startingMonth: null, lowThreshold: 1000 },
  meta: { generalGoal: 50000, emergencyGoal: 20000, theme: "dark", pin: null },
};

export default function App() {
  const [state, setState] = useState(EMPTY_STATE);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [month, setMonth] = useState(todayKey());
  const [showReport, setShowReport] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [unlocked, setUnlocked] = useState(true);
  const saveTimer = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get("mukti-khata-state");
        if (res && res.value) {
          const parsed = JSON.parse(res.value);
          setState({ ...EMPTY_STATE, ...parsed, meta: { ...EMPTY_STATE.meta, ...(parsed.meta || {}) } });
          if (parsed.meta && parsed.meta.pin) setUnlocked(false);
        }
      } catch (e) {
        // no existing data, start fresh
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await window.storage.set("mukti-khata-state", JSON.stringify(state));
      } catch (e) { /* ignore */ }
    }, 400);
    return () => clearTimeout(saveTimer.current);
  }, [state, loaded]);

  const update = (fn) => setState((s) => { const n = structuredClone(s); fn(n); return n; });

  // ---------- derived ----------
  const totalOriginal = useMemo(() => state.loans.reduce((s, l) => s + Number(l.totalAmount || 0), 0), [state.loans]);

  const paidTowardLoan = (loanId) => {
    const p = state.payments.filter((x) => x.loanId === loanId).reduce((s, x) => s + Number(x.amountPaid || 0), 0);
    const e = state.extras.filter((x) => x.loanId === loanId).reduce((s, x) => s + Number(x.amount || 0), 0);
    return p + e;
  };
  const remainingOf = (loan) => Math.max(0, Number(loan.totalAmount || 0) - paidTowardLoan(loan.id));
  const totalRemaining = useMemo(() => state.loans.reduce((s, l) => s + remainingOf(l), 0), [state.loans, state.payments, state.extras]);

  const paidTowardReceivable = (id) => {
    const p = state.receivablePayments.filter((x) => x.loanId === id).reduce((s, x) => s + Number(x.amountPaid || 0), 0);
    const e = state.receivableExtras.filter((x) => x.loanId === id).reduce((s, x) => s + Number(x.amount || 0), 0);
    return p + e;
  };
  const remainingOfReceivable = (r) => Math.max(0, Number(r.totalAmount || 0) - paidTowardReceivable(r.id));
  const totalReceivableOriginal = useMemo(() => state.receivables.reduce((s, r) => s + Number(r.totalAmount || 0), 0), [state.receivables]);
  const totalReceivableOutstanding = useMemo(() => state.receivables.reduce((s, r) => s + remainingOfReceivable(r), 0), [state.receivables, state.receivablePayments, state.receivableExtras]);

  const paymentsInMonth = (m) => state.payments.filter((p) => p.month === m);
  const extrasInMonth = (m) => state.extras.filter((p) => p.month === m);
  const incomesInMonth = (m) => state.incomes.filter((i) => i.month === m);

  const totalPaidInMonth = (m) => paymentsInMonth(m).reduce((s, p) => s + Number(p.amountPaid || 0), 0) + extrasInMonth(m).reduce((s, p) => s + Number(p.amount || 0), 0);
  const totalIncomeInMonth = (m) => incomesInMonth(m).reduce((s, i) => s + Number(i.amount || 0), 0);
  const totalDueInMonth = (m) => state.loans.filter((l) => l.emiType !== "irregular").reduce((s, l) => s + Number(l.monthlyEMI || 0), 0);
  const savingsInMonth = (m) => state.savings.filter((x) => x.month === m).reduce((s, x) => s + Number(x.amount || 0), 0);
  const totalSavings = useMemo(() => state.savings.reduce((s, x) => s + Number(x.amount || 0), 0), [state.savings]);

  // burndown series: past 8 months + up to 6 projected months
  const burndown = useMemo(() => {
    const months = [];
    for (let i = 7; i >= 0; i--) months.push(shiftMonth(todayKey(), -i));
    const series = months.map((m) => {
      const paidUpTo = state.payments.filter((p) => p.month <= m).reduce((s, p) => s + Number(p.amountPaid || 0), 0)
        + state.extras.filter((p) => p.month <= m).reduce((s, p) => s + Number(p.amount || 0), 0);
      return { month: m, label: shortLabel(m), remaining: Math.max(0, totalOriginal - paidUpTo), projected: null };
    });
    // average monthly payment over last 3 months with data
    const last3 = months.slice(-3).map((m) => totalPaidInMonth(m));
    const avg = last3.reduce((s, v) => s + v, 0) / (last3.filter((v) => v > 0).length || 1);
    let cur = totalRemaining;
    const lastReal = series[series.length - 1];
    lastReal.projected = lastReal.remaining;
    if (avg > 0 && cur > 0) {
      let m = todayKey();
      for (let i = 0; i < 8 && cur > 0; i++) {
        m = shiftMonth(m, 1);
        cur = Math.max(0, cur - avg);
        series.push({ month: m, label: shortLabel(m), remaining: null, projected: cur });
      }
    }
    return { series, avg };
  }, [state.loans, state.payments, state.extras, totalOriginal, totalRemaining]);

  const projectedFreeDate = useMemo(() => {
    if (totalRemaining <= 0) return "ঋণমুক্ত! 🎉";
    if (burndown.avg <= 0) return "তথ্য অপ্রতুল";
    const monthsLeft = Math.ceil(totalRemaining / burndown.avg);
    const key = shiftMonth(todayKey(), monthsLeft);
    return `${monthLabel(key)} (আনুমানিক)`;
  }, [totalRemaining, burndown]);

  const sortedLoans = state.loans; // order in array = priority order

  // ---------- UI ----------
  if (!loaded) {
    return (
      <div className="mk-root mk-loading">
        <style>{FONT_CSS}</style>
        <div className="mk-spinner" />
      </div>
    );
  }

  const theme = state.meta.theme || "dark";

  if (!unlocked) {
    return <LockScreen pin={state.meta.pin} theme={theme} onUnlock={() => setUnlocked(true)} />;
  }

  return (
    <div className={`mk-root ${theme === "light" ? "mk-light" : ""}`}>
      <style>{FONT_CSS}</style>
      <div className="mk-phone">
        <TopBar tab={tab} totalRemaining={totalRemaining} onOpenReport={() => setShowReport(true)} onOpenSettings={() => setShowSettings(true)} />
        <div className="mk-content">
          {tab === "dashboard" && (
            <Dashboard
              state={state} totalOriginal={totalOriginal} totalRemaining={totalRemaining}
              burndown={burndown} projectedFreeDate={projectedFreeDate} money={money}
              month={todayKey()} totalIncomeInMonth={totalIncomeInMonth} totalDueInMonth={totalDueInMonth}
              totalPaidInMonth={totalPaidInMonth} totalSavings={totalSavings} remainingOf={remainingOf}
              totalReceivableOutstanding={totalReceivableOutstanding}
              setTab={setTab}
            />
          )}
          {tab === "loans" && (
            <LoansAndReceivablesTab
              state={state} update={update} remainingOf={remainingOf} money={money}
              remainingOfReceivable={remainingOfReceivable}
            />
          )}
          {tab === "payments" && (
            <PaymentsTab state={state} update={update} month={month} setMonth={setMonth} money={money} remainingOf={remainingOf} />
          )}
          {tab === "income" && (
            <IncomeTab state={state} update={update} month={month} setMonth={setMonth} money={money} totalIncomeInMonth={totalIncomeInMonth} />
          )}
          {tab === "savings" && (
            <SavingsPlanTab
              state={state} update={update} money={money} totalSavings={totalSavings}
              incomesInMonth={incomesInMonth} totalDueInMonth={totalDueInMonth}
            />
          )}
          {tab === "cash" && (
            <CashTab state={state} update={update} money={money} />
          )}
          {tab === "plan" && (
            <PlanTab
              state={state} update={update} money={money}
              totalDueInMonth={totalDueInMonth} totalIncomeInMonth={totalIncomeInMonth}
              totalPaidInMonth={totalPaidInMonth} savingsInMonth={savingsInMonth}
            />
          )}
        </div>
        <BottomNav tab={tab} setTab={setTab} />
        {showReport && (
          <ReportModal
            state={state} totalOriginal={totalOriginal} totalRemaining={totalRemaining} remainingOf={remainingOf} money={money}
            totalReceivableOutstanding={totalReceivableOutstanding} remainingOfReceivable={remainingOfReceivable}
            onClose={() => setShowReport(false)}
          />
        )}
        {showSettings && (
          <SettingsModal state={state} update={update} onClose={() => setShowSettings(false)} />
        )}
      </div>
    </div>
  );
}

// ================= TOP BAR =================
function TopBar({ tab, totalRemaining, onOpenReport, onOpenSettings }) {
  const titles = {
    dashboard: "মুক্তিখাতা",
    loans: "ঋণ ও পাওনা",
    payments: "পেমেন্ট ট্র্যাকার",
    income: "আয়ের হিসাব",
    savings: "সঞ্চয় ও পরিকল্পনা",
    cash: "ক্যাশ হিসাব",
    plan: "মাসিক পরিকল্পনা",
  };
  return (
    <div className="mk-topbar mk-topbar-row">
      <div>
        <div className="mk-brand">{titles[tab]}</div>
        {tab === "dashboard" && <div className="mk-tagline">ঋণ থেকে মুক্তির পথে আপনার খাতা</div>}
      </div>
      <div className="mk-topbar-actions">
        <button className="mk-report-btn" onClick={onOpenReport} title="রিপোর্ট"><FileText size={18} /></button>
        <button className="mk-report-btn" onClick={onOpenSettings} title="সেটিংস"><SettingsIcon size={18} /></button>
      </div>
    </div>
  );
}

// ================= BOTTOM NAV =================
function BottomNav({ tab, setTab }) {
  const items = [
    { id: "dashboard", label: "হোম", icon: Home },
    { id: "loans", label: "ঋণ", icon: Landmark },
    { id: "payments", label: "পেমেন্ট", icon: Receipt },
    { id: "income", label: "আয়", icon: TrendingUp },
    { id: "savings", label: "সঞ্চয়", icon: PiggyBank },
    { id: "cash", label: "ক্যাশ", icon: Banknote },
    { id: "plan", label: "প্ল্যান", icon: Target },
  ];
  return (
    <div className="mk-bottomnav">
      {items.map((it) => {
        const Icon = it.icon;
        const active = tab === it.id;
        return (
          <button key={it.id} className={`mk-navbtn ${active ? "mk-navbtn-active" : ""}`} onClick={() => setTab(it.id)}>
            <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
            <span>{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ================= REPORT / EXPORT =================
function buildReportText(state, totalOriginal, totalRemaining, remainingOf, money, totalReceivableOutstanding, remainingOfReceivable) {
  const lines = [];
  lines.push("মুক্তিখাতা — সারসংক্ষেপ রিপোর্ট");
  lines.push(`তৈরির তারিখ: ${monthLabel(todayKey())}`);
  lines.push("");
  lines.push(`মোট ঋণ (মূল): ${money(totalOriginal)}`);
  lines.push(`মোট বকেয়া ঋণ: ${money(totalRemaining)}`);
  lines.push(`মোট পরিশোধিত: ${money(totalOriginal - totalRemaining)}`);
  lines.push("");
  lines.push("ঋণসমূহ (অগ্রাধিকার অনুসারে):");
  if (state.loans.length === 0) lines.push("— কোনো ঋণ যোগ করা হয়নি।");
  state.loans.forEach((l, i) => {
    const emiInfo = l.emiType === "irregular" ? "অনিয়মিত" : `কিস্তি ${money(l.monthlyEMI)}/মাস`;
    lines.push(`${i + 1}. ${l.name} — বকেয়া ${money(remainingOf(l))} / মোট ${money(l.totalAmount)} (${emiInfo})`);
  });
  lines.push("");
  lines.push(`মোট বকেয়া পাওনা (অন্যরা আমাকে দেবে): ${money(totalReceivableOutstanding)}`);
  if (state.receivables.length === 0) lines.push("— কোনো পাওনা যোগ করা হয়নি।");
  state.receivables.forEach((r, i) => {
    lines.push(`${i + 1}. ${r.name} — বকেয়া ${money(remainingOfReceivable(r))} / মোট ${money(r.totalAmount)}`);
  });
  lines.push("");
  const generalTotal = state.savings.filter((s) => (s.type || "general") === "general").reduce((s, x) => s + Number(x.amount || 0), 0);
  const emergencyTotal = state.savings.filter((s) => s.type === "emergency").reduce((s, x) => s + Number(x.amount || 0), 0);
  lines.push(`সাধারণ সঞ্চয়: ${money(generalTotal)} (লক্ষ্য ${money(state.meta.generalGoal || 0)})`);
  lines.push(`জরুরি তহবিল: ${money(emergencyTotal)} (লক্ষ্য ${money(state.meta.emergencyGoal || 0)})`);
  lines.push("");
  const netWorth = generalTotal + emergencyTotal + totalReceivableOutstanding - totalRemaining;
  lines.push(`নেট ওয়ার্থ (সঞ্চয়+পাওনা-ঋণ): ${netWorth < 0 ? "-" : ""}${money(Math.abs(netWorth))}`);
  lines.push("");
  const thisMonth = todayKey();
  const incomeThis = state.incomes.filter((i) => i.month === thisMonth).reduce((s, x) => s + Number(x.amount || 0), 0);
  lines.push(`${monthLabel(thisMonth)}-এর আয়: ${money(incomeThis)}`);
  return lines.join("\n");
}

function ReportModal({ state, totalOriginal, totalRemaining, remainingOf, money, totalReceivableOutstanding, remainingOfReceivable, onClose }) {
  const [copied, setCopied] = useState(false);
  const text = useMemo(() => buildReportText(state, totalOriginal, totalRemaining, remainingOf, money, totalReceivableOutstanding, remainingOfReceivable), [state, totalOriginal, totalRemaining, totalReceivableOutstanding]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (e) { /* clipboard unavailable */ }
  };
  const download = () => {
    try {
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "mukti-khata-report.txt";
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) { /* fallback to copy */ }
  };

  return (
    <div className="mk-modal-backdrop" onClick={onClose}>
      <div className="mk-modal mk-report-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mk-modal-head">
          <div>সারসংক্ষেপ রিপোর্ট</div>
          <button onClick={onClose}><X size={18} /></button>
        </div>
        <div className="mk-subtle" style={{ marginBottom: 10 }}>পুরো হিসাব এক জায়গায় — কপি করে যেকোনো জায়গায় পাঠাতে পারবেন, বা ফাইল হিসেবে সংরক্ষণ করতে পারবেন।</div>
        <pre className="mk-report-text">{text}</pre>
        <div className="mk-btnrow">
          <button className="mk-chip" onClick={copy}><Copy size={14} /> {copied ? "কপি হয়েছে ✓" : "কপি করুন"}</button>
          <button className="mk-chip" onClick={download}><Download size={14} /> ডাউনলোড (.txt)</button>
        </div>
      </div>
    </div>
  );
}


// ================= LOCK SCREEN =================
function LockScreen({ pin, theme, onUnlock }) {
  const [val, setVal] = useState("");
  const [error, setError] = useState(false);

  const submit = () => {
    if (val && val === pin) { onUnlock(); }
    else { setError(true); setVal(""); setTimeout(() => setError(false), 900); }
  };

  return (
    <div className={`mk-root ${theme === "light" ? "mk-light" : ""}`}>
      <style>{FONT_CSS}</style>
      <div className="mk-phone">
        <div className="mk-lock-screen">
          <div className="mk-empty-icon"><Lock size={26} /></div>
          <div className="mk-lock-title">মুক্তিখাতা লক করা আছে</div>
          <div className="mk-subtle" style={{ marginBottom: 18 }}>চালিয়ে যেতে আপনার পিন দিন</div>
          <input
            className={`mk-input mk-lock-input ${error ? "mk-shake" : ""}`}
            type="password"
            inputMode="numeric"
            autoFocus
            value={val}
            placeholder="৪-৬ সংখ্যার পিন"
            onChange={(e) => setVal(e.target.value.replace(/\D/g, ""))}
            onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
          />
          {error && <div className="mk-pin-error">পিন সঠিক নয়, আবার চেষ্টা করুন</div>}
          <button className="mk-btn-gold mk-full" onClick={submit}><Lock size={14} /> প্রবেশ করুন</button>
        </div>
      </div>
    </div>
  );
}

// ================= SETTINGS =================
function SettingsModal({ state, update, onClose }) {
  const [pinStep, setPinStep] = useState(null); // null | 'set' | 'verify-old' | 'new' | 'remove'
  const [inputVal, setInputVal] = useState("");
  const [error, setError] = useState("");

  const hasPin = !!state.meta.pin;
  const theme = state.meta.theme || "dark";

  const toggleTheme = () => update((s) => { s.meta.theme = (s.meta.theme || "dark") === "dark" ? "light" : "dark"; });

  const reset = () => { setPinStep(null); setInputVal(""); setError(""); };

  const submitSet = () => {
    if (!/^\d{4,6}$/.test(inputVal)) { setError("৪-৬ সংখ্যার পিন দিন"); return; }
    update((s) => { s.meta.pin = inputVal; });
    reset();
  };
  const submitVerifyOld = () => {
    if (inputVal !== state.meta.pin) { setError("পিন মিলছে না"); return; }
    setInputVal(""); setError(""); setPinStep("new");
  };
  const submitNew = () => {
    if (!/^\d{4,6}$/.test(inputVal)) { setError("৪-৬ সংখ্যার পিন দিন"); return; }
    update((s) => { s.meta.pin = inputVal; });
    reset();
  };
  const submitRemove = () => {
    if (inputVal !== state.meta.pin) { setError("পিন মিলছে না"); return; }
    update((s) => { s.meta.pin = null; });
    reset();
  };

  return (
    <div className="mk-modal-backdrop" onClick={onClose}>
      <div className="mk-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mk-modal-head">
          <div>সেটিংস</div>
          <button onClick={onClose}><X size={18} /></button>
        </div>

        <div className="mk-settings-row">
          <div>
            <div className="mk-settings-label">থিম</div>
            <div className="mk-subtle">{theme === "dark" ? "গাঢ় (ডার্ক)" : "হালকা (লাইট)"}</div>
          </div>
          <button className="mk-theme-toggle" onClick={toggleTheme}>
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            {theme === "dark" ? "লাইট করুন" : "ডার্ক করুন"}
          </button>
        </div>

        <div className="mk-settings-row" style={{ marginTop: 14 }}>
          <div>
            <div className="mk-settings-label">পিন লক</div>
            <div className="mk-subtle">{hasPin ? "চালু আছে ✓" : "বন্ধ আছে"}</div>
          </div>
          <Lock size={18} />
        </div>

        {!pinStep && (
          <div className="mk-btnrow" style={{ marginTop: 10 }}>
            {!hasPin && <button className="mk-chip" onClick={() => setPinStep("set")}>পিন চালু করুন</button>}
            {hasPin && <button className="mk-chip" onClick={() => setPinStep("verify-old")}>পিন পরিবর্তন</button>}
            {hasPin && <button className="mk-chip mk-danger-text" onClick={() => setPinStep("remove")}>পিন বন্ধ করুন</button>}
          </div>
        )}

        {pinStep === "set" && (
          <div className="mk-pin-flow">
            <label className="mk-label">নতুন পিন (৪-৬ সংখ্যা)</label>
            <input className="mk-input" type="password" inputMode="numeric" autoFocus value={inputVal} onChange={(e) => setInputVal(e.target.value.replace(/\D/g, ""))} />
            {error && <div className="mk-pin-error">{error}</div>}
            <div className="mk-btnrow" style={{ marginTop: 8 }}>
              <button className="mk-btn-gold" onClick={submitSet}>সংরক্ষণ করুন</button>
              <button className="mk-chip" onClick={reset}>বাতিল</button>
            </div>
          </div>
        )}
        {pinStep === "verify-old" && (
          <div className="mk-pin-flow">
            <label className="mk-label">বর্তমান পিন দিন</label>
            <input className="mk-input" type="password" inputMode="numeric" autoFocus value={inputVal} onChange={(e) => setInputVal(e.target.value.replace(/\D/g, ""))} />
            {error && <div className="mk-pin-error">{error}</div>}
            <div className="mk-btnrow" style={{ marginTop: 8 }}>
              <button className="mk-btn-gold" onClick={submitVerifyOld}>যাচাই করুন</button>
              <button className="mk-chip" onClick={reset}>বাতিল</button>
            </div>
          </div>
        )}
        {pinStep === "new" && (
          <div className="mk-pin-flow">
            <label className="mk-label">নতুন পিন দিন</label>
            <input className="mk-input" type="password" inputMode="numeric" autoFocus value={inputVal} onChange={(e) => setInputVal(e.target.value.replace(/\D/g, ""))} />
            {error && <div className="mk-pin-error">{error}</div>}
            <div className="mk-btnrow" style={{ marginTop: 8 }}>
              <button className="mk-btn-gold" onClick={submitNew}>সংরক্ষণ করুন</button>
              <button className="mk-chip" onClick={reset}>বাতিল</button>
            </div>
          </div>
        )}
        {pinStep === "remove" && (
          <div className="mk-pin-flow">
            <label className="mk-label">নিশ্চিত করতে বর্তমান পিন দিন</label>
            <input className="mk-input" type="password" inputMode="numeric" autoFocus value={inputVal} onChange={(e) => setInputVal(e.target.value.replace(/\D/g, ""))} />
            {error && <div className="mk-pin-error">{error}</div>}
            <div className="mk-btnrow" style={{ marginTop: 8 }}>
              <button className="mk-btn-gold" onClick={submitRemove}>পিন বন্ধ করুন</button>
              <button className="mk-chip" onClick={reset}>বাতিল</button>
            </div>
          </div>
        )}
        <div className="mk-subtle" style={{ marginTop: 16 }}>খেয়াল রাখবেন: এই পিন শুধু দ্রুত উঁকি দেওয়া ঠেকানোর জন্য একটি সাধারণ লক — এটি ডেটা এনক্রিপ্ট করে না।</div>
      </div>
    </div>
  );
}


function LedgerRow({ label, value, sub }) {
  return (
    <div className="mk-ledger-row">
      <span className="mk-ledger-label">{label}</span>
      <span className="mk-ledger-leader" />
      <span className="mk-ledger-value">{value}</span>
      {sub && <span className="mk-ledger-sub">{sub}</span>}
    </div>
  );
}
function LedgerTotal({ label, value, tone }) {
  return (
    <div className={`mk-total ${tone || ""}`}>
      <span className="mk-total-label">{label}</span>
      <span className="mk-total-value">{value}</span>
    </div>
  );
}
function EmptyState({ icon: Icon, title, desc, cta, onClick }) {
  return (
    <div className="mk-empty">
      <div className="mk-empty-icon"><Icon size={26} /></div>
      <div className="mk-empty-title">{title}</div>
      <div className="mk-empty-desc">{desc}</div>
      {cta && <button className="mk-btn-gold" onClick={onClick}><Plus size={16} /> {cta}</button>}
    </div>
  );
}

// ================= DASHBOARD =================
function Dashboard({ state, totalOriginal, totalRemaining, burndown, projectedFreeDate, money, month, totalIncomeInMonth, totalDueInMonth, totalPaidInMonth, totalSavings, remainingOf, totalReceivableOutstanding, setTab }) {
  const paidPct = totalOriginal > 0 ? Math.min(100, Math.round(((totalOriginal - totalRemaining) / totalOriginal) * 100)) : 0;
  const income = totalIncomeInMonth(month);
  const due = totalDueInMonth(month);
  const paid = totalPaidInMonth(month);
  const netWorth = totalSavings + totalReceivableOutstanding - totalRemaining;
  const dti = income > 0 ? Math.round((due / income) * 100) : null;
  const dtiTone = dti === null ? "neutral" : dti < 30 ? "good" : dti < 50 ? "warn" : "bad";
  const dtiMsg = dti === null
    ? "এই মাসের আয়ের তথ্য যোগ করুন"
    : dti < 30 ? "স্বাস্থ্যকর অবস্থা — চিন্তার কিছু নেই"
    : dti < 50 ? "সতর্ক থাকুন — কিস্তি একটু বেশি"
    : "ঝুঁকিপূর্ণ — কিস্তি আয়ের তুলনায় অনেক বেশি";

  const chartData = burndown.series.map((s) => ({ label: s.label, remaining: s.remaining, projected: s.projected }));

  const upcoming = [...state.loans].map((l) => {
    const p = state.payments.find((x) => x.loanId === l.id && x.month === month);
    return { loan: l, due: Number(l.monthlyEMI || 0), paidAmt: p ? Number(p.amountPaid || 0) : 0 };
  });

  const hasAnyData = state.loans.length > 0 || state.receivables.length > 0 || state.incomes.length > 0 || state.savings.length > 0;

  return (
    <div className="mk-tab-pad">
      {!hasAnyData ? (
        <EmptyState icon={Landmark} title="এখনো কোনো তথ্য যোগ করা হয়নি" desc="প্রথমে আপনার ঋণ, আয় বা সঞ্চয় যোগ করুন, তারপর এখানে পুরো চিত্র দেখতে পাবেন।" cta="ঋণ যোগ করুন" onClick={() => setTab("loans")} />
      ) : (
        <>
          <div className="mk-hero">
            <div className="mk-hero-label">মোট বকেয়া ঋণ</div>
            <div className="mk-hero-number">{money(totalRemaining)}</div>
            <div className="mk-hero-rule" />
            <div className="mk-hero-meta">
              <span>{paidPct}% পরিশোধিত</span>
              <span className="mk-dot" />
              <span>মুক্তির সম্ভাব্য মাস: {projectedFreeDate}</span>
            </div>
            <div className="mk-progress-track"><div className="mk-progress-fill" style={{ width: `${paidPct}%` }} /></div>
          </div>

          {state.loans.length > 0 && (
            <div className="mk-card">
              <div className="mk-card-title">ঋণ কমার গ্রাফ</div>
              <ResponsiveContainer width="100%" height={180}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="gRem" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#C9A24B" stopOpacity={0.55} />
                      <stop offset="100%" stopColor="#C9A24B" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gProj" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4FD1A5" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#4FD1A5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#25423F" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" stroke="#8FA3A0" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#8FA3A0" fontSize={10} tickLine={false} axisLine={false} width={40} tickFormatter={(v) => v >= 1000 ? `${Math.round(v / 1000)}k` : v} />
                  <Tooltip contentStyle={{ background: "#0F2624", border: "1px solid #2E4E4A", borderRadius: 10, fontFamily: "Hind Siliguri" }} formatter={(v) => money(v)} />
                  <Area type="monotone" dataKey="remaining" stroke="#C9A24B" fill="url(#gRem)" strokeWidth={2} connectNulls />
                  <Area type="monotone" dataKey="projected" stroke="#4FD1A5" strokeDasharray="4 3" fill="url(#gProj)" strokeWidth={2} connectNulls />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="mk-grid2">
            <StatMini label="এই মাসের আয়" value={money(income)} tone="mint" />
            <StatMini label="এই মাসের কিস্তি" value={money(due)} tone="gold" />
            <StatMini label="পরিশোধিত" value={money(paid)} tone="mint" />
            <StatMini label="সঞ্চয়" value={money(totalSavings)} tone="gold" />
          </div>

          <div className="mk-card">
            <div className="mk-card-title">আর্থিক অবস্থার সারসংক্ষেপ</div>
            <LedgerRow label="সঞ্চয় (সাধারণ + জরুরি তহবিল)" value={money(totalSavings)} />
            <LedgerRow label="পাওনা (অন্যরা আমাকে দেবে)" value={money(totalReceivableOutstanding)} />
            <LedgerRow label="ঋণ (আমি অন্যদের দেব)" value={`- ${money(totalRemaining)}`} />
            <LedgerTotal label="নেট ওয়ার্থ" value={`${netWorth < 0 ? "-" : ""}${money(Math.abs(netWorth))}`} tone={netWorth >= 0 ? "mk-tone-good" : "mk-tone-warn"} />
          </div>

          <div className="mk-card">
            <div className="mk-card-title">ঋণ-আয় অনুপাত (DTI)</div>
            <div className="mk-dti-row">
              <div className="mk-dti-ring-wrap">
                <svg viewBox="0 0 36 36" className="mk-dti-ring">
                  <path className="mk-dti-track" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <path className={`mk-dti-fill mk-dti-${dtiTone}`} strokeDasharray={`${Math.min(dti ?? 0, 100)}, 100`} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                </svg>
                <div className="mk-dti-value">{dti === null ? "—" : `${dti}%`}</div>
              </div>
              <div className="mk-dti-text">
                <div className={`mk-dti-status mk-dti-${dtiTone}`}>{dtiMsg}</div>
                <div className="mk-subtle">এই মাসের কিস্তি {money(due)} · আয় {money(income)}</div>
              </div>
            </div>
          </div>

          {state.loans.length > 0 && (
            <div className="mk-card">
              <div className="mk-card-title">এই মাসের অগ্রাধিকার তালিকা</div>
              {upcoming.map(({ loan, due, paidAmt }, idx) => (
                <LedgerRow
                  key={loan.id}
                  label={`${idx + 1}. ${loan.name}`}
                  value={loan.emiType === "irregular" ? (paidAmt > 0 ? money(paidAmt) : "অনিয়মিত") : money(due)}
                  sub={loan.emiType === "irregular" ? (paidAmt > 0 ? "পরিশোধিত ✓" : "নির্ধারিত নয়") : (paidAmt >= due ? "পরিশোধিত ✓" : paidAmt > 0 ? "আংশিক" : "বাকি")}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
function StatMini({ label, value, tone }) {
  return (
    <div className={`mk-stat mk-stat-${tone}`}>
      <div className="mk-stat-label">{label}</div>
      <div className="mk-stat-value">{value}</div>
    </div>
  );
}

// ================= LOANS + RECEIVABLES WRAPPER =================
function LoansAndReceivablesTab({ state, update, remainingOf, remainingOfReceivable, money }) {
  const [view, setView] = useState("debt"); // 'debt' | 'credit'
  return (
    <div>
      <div className="mk-subtab-wrap">
        <div className="mk-segmented mk-segmented-wide">
          <button type="button" className={view === "debt" ? "mk-seg-active" : ""} onClick={() => setView("debt")}><Landmark size={14} /> আমার ঋণ</button>
          <button type="button" className={view === "credit" ? "mk-seg-active" : ""} onClick={() => setView("credit")}><Wallet size={14} /> আমার পাওনা</button>
        </div>
      </div>
      {view === "debt"
        ? <LoansTab state={state} update={update} remainingOf={remainingOf} money={money} />
        : <ReceivablesTab state={state} update={update} remainingOfReceivable={remainingOfReceivable} money={money} />}
    </div>
  );
}

// ================= LOANS TAB =================
function LoansTab({ state, update, remainingOf, paidTowardLoan, money }) {
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);

  const move = (idx, dir) => update((s) => {
    const j = idx + dir;
    if (j < 0 || j >= s.loans.length) return;
    const tmp = s.loans[idx]; s.loans[idx] = s.loans[j]; s.loans[j] = tmp;
  });
  const setManualPriority = (idx, newPos) => update((s) => {
    if (!newPos || newPos < 1) return;
    const clamped = Math.min(Math.max(1, newPos), s.loans.length) - 1;
    const [item] = s.loans.splice(idx, 1);
    s.loans.splice(clamped, 0, item);
  });
  const sortAvalanche = () => update((s) => { s.loans.sort((a, b) => Number(b.interestRate || 0) - Number(a.interestRate || 0)); });
  const sortSnowball = () => update((s) => { s.loans.sort((a, b) => remainingOf(a) - remainingOf(b)); });
  const removeLoan = (id) => update((s) => {
    s.loans = s.loans.filter((l) => l.id !== id);
    s.payments = s.payments.filter((p) => p.loanId !== id);
    s.extras = s.extras.filter((p) => p.loanId !== id);
  });

  const detailLoan = detail ? state.loans.find((l) => l.id === detail) : null;

  if (detailLoan) {
    return <LoanDetail loan={detailLoan} state={state} update={update} money={money} remainingOf={remainingOf} onBack={() => setDetail(null)} onEdit={() => { setEditing(detailLoan); setDetail(null); }} />;
  }

  return (
    <div className="mk-tab-pad">
      <div className="mk-row-between">
        <div className="mk-subtle">অগ্রাধিকার অনুযায়ী সাজানো — উপরের ঋণ আগে পরিশোধ করুন</div>
      </div>
      <div className="mk-btnrow">
        <button className="mk-chip" onClick={sortAvalanche}><Flame size={14} /> সুদ বেশি আগে</button>
        <button className="mk-chip" onClick={sortSnowball}><ArrowUpDown size={14} /> ছোট ঋণ আগে</button>
      </div>

      {state.loans.length === 0 && (
        <EmptyState icon={Landmark} title="কোনো ঋণ নেই" desc="কার কাছে কত ঋণ আছে যোগ করে শুরু করুন।" cta="প্রথম ঋণ যোগ করুন" onClick={() => setShowAdd(true)} />
      )}

      {state.loans.map((loan, idx) => {
        const remaining = remainingOf(loan);
        const pct = loan.totalAmount > 0 ? Math.round(((loan.totalAmount - remaining) / loan.totalAmount) * 100) : 0;
        return (
          <div className="mk-loan-card" key={loan.id}>
            <div className="mk-loan-top">
              <input
                className="mk-priority-input"
                type="number"
                min="1"
                max={state.loans.length}
                value={idx + 1}
                onChange={(e) => setManualPriority(idx, Number(e.target.value))}
                title="অগ্রাধিকার নম্বর ম্যানুয়ালি বসান"
              />
              <div className="mk-loan-name" onClick={() => setDetail(loan.id)}>{loan.name}</div>
              <div className="mk-loan-arrows">
                <button onClick={() => move(idx, -1)} disabled={idx === 0}><ChevronUp size={16} /></button>
                <button onClick={() => move(idx, 1)} disabled={idx === state.loans.length - 1}><ChevronDown size={16} /></button>
              </div>
            </div>
            <div className="mk-loan-amounts" onClick={() => setDetail(loan.id)}>
              <span className="mk-loan-remaining">{money(remaining)}</span>
              <span className="mk-loan-of">/ {money(loan.totalAmount)}</span>
            </div>
            <div className="mk-progress-track thin"><div className="mk-progress-fill mint" style={{ width: `${pct}%` }} /></div>
            <div className="mk-loan-meta">
              <span>{loan.emiType === "irregular" ? "কিস্তির ধরন: অনিয়মিত" : `মাসিক কিস্তি: ${money(loan.monthlyEMI)}`}</span>
              {loan.interestRate ? <span>সুদ: {loan.interestRate}%</span> : null}
            </div>
            <div className="mk-loan-actions">
              <button onClick={() => setEditing(loan)}><Pencil size={14} /> এডিট</button>
              <button onClick={() => removeLoan(loan.id)} className="mk-danger-text"><Trash2 size={14} /> মুছুন</button>
            </div>
          </div>
        );
      })}

      {state.loans.length > 0 && (
        <button className="mk-fab" onClick={() => setShowAdd(true)}><Plus size={20} /></button>
      )}

      {(showAdd || editing) && (
        <LoanForm
          initial={editing}
          onClose={() => { setShowAdd(false); setEditing(null); }}
          onSave={(data) => {
            update((s) => {
              if (editing) {
                const i = s.loans.findIndex((l) => l.id === editing.id);
                s.loans[i] = { ...s.loans[i], ...data };
              } else {
                s.loans.push({ id: uid(), ...data });
              }
            });
            setShowAdd(false); setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function LoanForm({ initial, onClose, onSave }) {
  const [name, setName] = useState(initial?.name || "");
  const [totalAmount, setTotalAmount] = useState(initial?.totalAmount || "");
  const [emiType, setEmiType] = useState(initial?.emiType || "fixed");
  const [monthlyEMI, setMonthlyEMI] = useState(initial?.monthlyEMI || "");
  const [interestRate, setInterestRate] = useState(initial?.interestRate || "");
  const [notes, setNotes] = useState(initial?.notes || "");

  const valid = name.trim() && Number(totalAmount) > 0 && (emiType === "irregular" || Number(monthlyEMI) > 0);

  return (
    <div className="mk-modal-backdrop" onClick={onClose}>
      <div className="mk-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mk-modal-head">
          <div>{initial ? "ঋণ এডিট করুন" : "নতুন ঋণ যোগ করুন"}</div>
          <button onClick={onClose}><X size={18} /></button>
        </div>
        <label className="mk-label">কার কাছে ঋণ (নাম)</label>
        <input className="mk-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="যেমন: করিম ভাই / ব্যাংক" />
        <label className="mk-label">মোট ঋণের পরিমাণ</label>
        <input className="mk-input" type="number" value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)} placeholder="৳" />
        <label className="mk-label">কিস্তির ধরন</label>
        <div className="mk-segmented">
          <button type="button" className={emiType === "fixed" ? "mk-seg-active" : ""} onClick={() => setEmiType("fixed")}>মাসিক নির্দিষ্ট কিস্তি</button>
          <button type="button" className={emiType === "irregular" ? "mk-seg-active" : ""} onClick={() => setEmiType("irregular")}>অনিয়মিত / যখন খুশি</button>
        </div>
        {emiType === "fixed" ? (
          <>
            <label className="mk-label">মাসিক কিস্তি (EMI)</label>
            <input className="mk-input" type="number" value={monthlyEMI} onChange={(e) => setMonthlyEMI(e.target.value)} placeholder="৳" />
          </>
        ) : (
          <div className="mk-subtle" style={{ margin: "8px 0" }}>এই ঋণের নির্দিষ্ট মাসিক কিস্তি নেই। পেমেন্ট ট্যাব থেকে যখনই যা পরিশোধ করবেন, তা সরাসরি বকেয়া থেকে কমে যাবে।</div>
        )}
        <label className="mk-label">সুদের হার % (ঐচ্ছিক)</label>
        <input className="mk-input" type="number" value={interestRate} onChange={(e) => setInterestRate(e.target.value)} placeholder="0" />
        <label className="mk-label">নোট (ঐচ্ছিক)</label>
        <input className="mk-input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="বিস্তারিত" />
        <button className="mk-btn-gold mk-full" disabled={!valid} onClick={() => onSave({ name: name.trim(), totalAmount: Number(totalAmount), monthlyEMI: emiType === "irregular" ? 0 : Number(monthlyEMI), emiType, interestRate: Number(interestRate) || 0, notes })}>
          সংরক্ষণ করুন
        </button>
      </div>
    </div>
  );
}

function LoanDetail({ loan, state, update, money, remainingOf, onBack, onEdit }) {
  const [showExtra, setShowExtra] = useState(false);
  const remaining = remainingOf(loan);
  const history = [...state.payments.filter((p) => p.loanId === loan.id), ...state.extras.filter((p) => p.loanId === loan.id).map((p) => ({ ...p, isExtra: true, amountPaid: p.amount }))]
    .sort((a, b) => (a.month < b.month ? 1 : -1));

  return (
    <div className="mk-tab-pad">
      <button className="mk-back" onClick={onBack}><ChevronLeft size={16} /> সব ঋণ</button>
      <div className="mk-hero" style={{ marginTop: 10 }}>
        <div className="mk-hero-label">{loan.name} — বকেয়া</div>
        <div className="mk-hero-number">{money(remaining)}</div>
        <div className="mk-hero-rule" />
        <div className="mk-hero-meta">
          <span>মোট: {money(loan.totalAmount)}</span>
          <span className="mk-dot" />
          <span>{loan.emiType === "irregular" ? "কিস্তির ধরন: অনিয়মিত" : `কিস্তি: ${money(loan.monthlyEMI)}/মাস`}</span>
        </div>
      </div>
      <div className="mk-btnrow">
        <button className="mk-chip" onClick={onEdit}><Pencil size={14} /> এডিট</button>
        <button className="mk-chip mk-chip-flame" onClick={() => setShowExtra(true)}><Flame size={14} /> লোন ডায়েট (অতিরিক্ত পরিশোধ)</button>
      </div>
      <div className="mk-card">
        <div className="mk-card-title">পরিশোধের ইতিহাস</div>
        {history.length === 0 && <div className="mk-subtle">এখনো কোনো পেমেন্ট রেকর্ড নেই।</div>}
        {history.map((h) => (
          <LedgerRow key={h.id} label={h.isExtra ? `${monthLabel(h.month)} — লোন ডায়েট 🔥` : monthLabel(h.month)} value={money(h.amountPaid)} sub={h.isExtra ? "অতিরিক্ত" : (h.amountPaid >= h.amountDue ? "পূর্ণ" : "আংশিক")} />
        ))}
      </div>
      {showExtra && (
        <ExtraPaymentForm loan={loan} onClose={() => setShowExtra(false)} onSave={(amount, note) => {
          update((s) => { s.extras.push({ id: uid(), loanId: loan.id, month: todayKey(), amount, note, date: new Date().toISOString() }); });
          setShowExtra(false);
        }} />
      )}
    </div>
  );
}

function ExtraPaymentForm({ loan, onClose, onSave }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  return (
    <div className="mk-modal-backdrop" onClick={onClose}>
      <div className="mk-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mk-modal-head">
          <div>লোন ডায়েট 🔥 — {loan.name}</div>
          <button onClick={onClose}><X size={18} /></button>
        </div>
        <div className="mk-subtle" style={{ marginBottom: 10 }}>নির্ধারিত কিস্তির বাইরে অতিরিক্ত যা পরিশোধ করছেন, তা সরাসরি বকেয়া থেকে কমে যাবে।</div>
        <label className="mk-label">অতিরিক্ত পরিমাণ</label>
        <input className="mk-input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="৳" autoFocus />
        <label className="mk-label">নোট (ঐচ্ছিক)</label>
        <input className="mk-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="যেমন: বোনাস থেকে" />
        <button className="mk-btn-gold mk-full" disabled={!(Number(amount) > 0)} onClick={() => onSave(Number(amount), note)}>বকেয়া কমান</button>
      </div>
    </div>
  );
}

// ================= RECEIVABLES TAB (পাওনা) =================
function ReceivablesTab({ state, update, remainingOfReceivable, money }) {
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);

  const move = (idx, dir) => update((s) => {
    const j = idx + dir;
    if (j < 0 || j >= s.receivables.length) return;
    const tmp = s.receivables[idx]; s.receivables[idx] = s.receivables[j]; s.receivables[j] = tmp;
  });
  const setManualPriority = (idx, newPos) => update((s) => {
    if (!newPos || newPos < 1) return;
    const clamped = Math.min(Math.max(1, newPos), s.receivables.length) - 1;
    const [item] = s.receivables.splice(idx, 1);
    s.receivables.splice(clamped, 0, item);
  });
  const removeReceivable = (id) => update((s) => {
    s.receivables = s.receivables.filter((l) => l.id !== id);
    s.receivablePayments = s.receivablePayments.filter((p) => p.loanId !== id);
    s.receivableExtras = s.receivableExtras.filter((p) => p.loanId !== id);
  });

  const detailItem = detail ? state.receivables.find((l) => l.id === detail) : null;

  if (detailItem) {
    return <ReceivableDetail item={detailItem} state={state} update={update} money={money} remainingOfReceivable={remainingOfReceivable} onBack={() => setDetail(null)} onEdit={() => { setEditing(detailItem); setDetail(null); }} />;
  }

  return (
    <div className="mk-tab-pad">
      <div className="mk-row-between">
        <div className="mk-subtle">যাকে টাকা ধার দিয়েছেন, তার পরিশোধ এখানে ট্র্যাক করুন</div>
      </div>

      {state.receivables.length === 0 && (
        <EmptyState icon={Wallet} title="কোনো পাওনা যোগ করা নেই" desc="কাউকে ধার দিলে এখানে যোগ করুন, ফেরত পাওয়া টাকা ট্র্যাক করতে পারবেন।" cta="প্রথম পাওনা যোগ করুন" onClick={() => setShowAdd(true)} />
      )}

      {state.receivables.map((item, idx) => {
        const remaining = remainingOfReceivable(item);
        const pct = item.totalAmount > 0 ? Math.round(((item.totalAmount - remaining) / item.totalAmount) * 100) : 0;
        return (
          <div className="mk-loan-card" key={item.id}>
            <div className="mk-loan-top">
              <input
                className="mk-priority-input"
                type="number"
                min="1"
                max={state.receivables.length}
                value={idx + 1}
                onChange={(e) => setManualPriority(idx, Number(e.target.value))}
                title="ক্রম ম্যানুয়ালি বসান"
              />
              <div className="mk-loan-name" onClick={() => setDetail(item.id)}>{item.name}</div>
              <div className="mk-loan-arrows">
                <button onClick={() => move(idx, -1)} disabled={idx === 0}><ChevronUp size={16} /></button>
                <button onClick={() => move(idx, 1)} disabled={idx === state.receivables.length - 1}><ChevronDown size={16} /></button>
              </div>
            </div>
            <div className="mk-loan-amounts" onClick={() => setDetail(item.id)}>
              <span className="mk-loan-remaining">{money(remaining)}</span>
              <span className="mk-loan-of">/ {money(item.totalAmount)}</span>
            </div>
            <div className="mk-progress-track thin"><div className="mk-progress-fill mint" style={{ width: `${pct}%` }} /></div>
            <div className="mk-loan-meta">
              <span>{item.emiType === "irregular" ? "ফেরতের ধরন: অনিয়মিত" : `মাসিক ফেরত: ${money(item.monthlyEMI)}`}</span>
            </div>
            <div className="mk-loan-actions">
              <button onClick={() => setEditing(item)}><Pencil size={14} /> এডিট</button>
              <button onClick={() => removeReceivable(item.id)} className="mk-danger-text"><Trash2 size={14} /> মুছুন</button>
            </div>
          </div>
        );
      })}

      {state.receivables.length > 0 && (
        <button className="mk-fab" onClick={() => setShowAdd(true)}><Plus size={20} /></button>
      )}

      {(showAdd || editing) && (
        <ReceivableForm
          initial={editing}
          onClose={() => { setShowAdd(false); setEditing(null); }}
          onSave={(data) => {
            update((s) => {
              if (editing) {
                const i = s.receivables.findIndex((l) => l.id === editing.id);
                s.receivables[i] = { ...s.receivables[i], ...data };
              } else {
                s.receivables.push({ id: uid(), ...data });
              }
            });
            setShowAdd(false); setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function ReceivableForm({ initial, onClose, onSave }) {
  const [name, setName] = useState(initial?.name || "");
  const [totalAmount, setTotalAmount] = useState(initial?.totalAmount || "");
  const [emiType, setEmiType] = useState(initial?.emiType || "fixed");
  const [monthlyEMI, setMonthlyEMI] = useState(initial?.monthlyEMI || "");
  const [notes, setNotes] = useState(initial?.notes || "");

  const valid = name.trim() && Number(totalAmount) > 0 && (emiType === "irregular" || Number(monthlyEMI) > 0);

  return (
    <div className="mk-modal-backdrop" onClick={onClose}>
      <div className="mk-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mk-modal-head">
          <div>{initial ? "পাওনা এডিট করুন" : "নতুন পাওনা যোগ করুন"}</div>
          <button onClick={onClose}><X size={18} /></button>
        </div>
        <label className="mk-label">কাকে দিয়েছেন (নাম)</label>
        <input className="mk-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="যেমন: রহিম ভাই" />
        <label className="mk-label">মোট দেওয়া পরিমাণ</label>
        <input className="mk-input" type="number" value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)} placeholder="৳" />
        <label className="mk-label">ফেরতের ধরন</label>
        <div className="mk-segmented">
          <button type="button" className={emiType === "fixed" ? "mk-seg-active" : ""} onClick={() => setEmiType("fixed")}>মাসিক নির্দিষ্ট ফেরত</button>
          <button type="button" className={emiType === "irregular" ? "mk-seg-active" : ""} onClick={() => setEmiType("irregular")}>অনিয়মিত / যখন খুশি</button>
        </div>
        {emiType === "fixed" ? (
          <>
            <label className="mk-label">মাসিক ফেরতের পরিমাণ</label>
            <input className="mk-input" type="number" value={monthlyEMI} onChange={(e) => setMonthlyEMI(e.target.value)} placeholder="৳" />
          </>
        ) : (
          <div className="mk-subtle" style={{ margin: "8px 0" }}>নির্দিষ্ট মাসিক ফেরত নেই। যখনই টাকা ফেরত পাবেন, পেমেন্ট ট্যাব থেকে লিখে রাখুন।</div>
        )}
        <label className="mk-label">নোট (ঐচ্ছিক)</label>
        <input className="mk-input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="বিস্তারিত" />
        <button className="mk-btn-gold mk-full" disabled={!valid} onClick={() => onSave({ name: name.trim(), totalAmount: Number(totalAmount), monthlyEMI: emiType === "irregular" ? 0 : Number(monthlyEMI), emiType, notes })}>
          সংরক্ষণ করুন
        </button>
      </div>
    </div>
  );
}

function ReceivableDetail({ item, state, update, money, remainingOfReceivable, onBack, onEdit }) {
  const [showExtra, setShowExtra] = useState(false);
  const thisMonth = todayKey();
  const thisMonthRec = state.receivablePayments.find((p) => p.loanId === item.id && p.month === thisMonth);
  const [monthAmt, setMonthAmt] = useState(thisMonthRec ? thisMonthRec.amountPaid : "");
  const remaining = remainingOfReceivable(item);
  const history = [...state.receivablePayments.filter((p) => p.loanId === item.id), ...state.receivableExtras.filter((p) => p.loanId === item.id).map((p) => ({ ...p, isExtra: true, amountPaid: p.amount }))]
    .sort((a, b) => (a.month < b.month ? 1 : -1));

  const saveThisMonth = () => update((s) => {
    const idx = s.receivablePayments.findIndex((p) => p.loanId === item.id && p.month === thisMonth);
    const data = { id: thisMonthRec?.id || uid(), loanId: item.id, month: thisMonth, amountDue: Number(item.monthlyEMI || 0), amountPaid: Number(monthAmt) || 0, date: new Date().toISOString() };
    if (idx >= 0) s.receivablePayments[idx] = data; else s.receivablePayments.push(data);
  });

  return (
    <div className="mk-tab-pad">
      <button className="mk-back" onClick={onBack}><ChevronLeft size={16} /> সব পাওনা</button>
      <div className="mk-hero" style={{ marginTop: 10 }}>
        <div className="mk-hero-label">{item.name} — বকেয়া পাওনা</div>
        <div className="mk-hero-number">{money(remaining)}</div>
        <div className="mk-hero-rule" />
        <div className="mk-hero-meta">
          <span>মোট দিয়েছেন: {money(item.totalAmount)}</span>
          <span className="mk-dot" />
          <span>{item.emiType === "irregular" ? "ফেরতের ধরন: অনিয়মিত" : `ফেরত: ${money(item.monthlyEMI)}/মাস`}</span>
        </div>
      </div>
      <div className="mk-btnrow">
        <button className="mk-chip" onClick={onEdit}><Pencil size={14} /> এডিট</button>
        <button className="mk-chip mk-chip-flame" onClick={() => setShowExtra(true)}><Flame size={14} /> বাড়তি ফেরত পেয়েছি</button>
      </div>
      <div className="mk-card">
        <div className="mk-card-title">{monthLabel(thisMonth)}-এ কত ফেরত পেয়েছেন</div>
        <div className="mk-btnrow">
          <input className="mk-input" style={{ flex: 1 }} type="number" placeholder="৳" value={monthAmt} onChange={(e) => setMonthAmt(e.target.value)} />
          <button className="mk-btn-gold small" onClick={saveThisMonth}><Check size={14} /> সংরক্ষণ</button>
        </div>
      </div>
      <div className="mk-card">
        <div className="mk-card-title">ফেরতের ইতিহাস</div>
        {history.length === 0 && <div className="mk-subtle">এখনো কোনো ফেরত রেকর্ড নেই।</div>}
        {history.map((h) => (
          <LedgerRow key={h.id} label={h.isExtra ? `${monthLabel(h.month)} — বাড়তি ফেরত` : monthLabel(h.month)} value={money(h.amountPaid)} sub={h.isExtra ? "অতিরিক্ত" : (h.amountPaid >= h.amountDue ? "পূর্ণ" : "আংশিক")} />
        ))}
      </div>
      {showExtra && (
        <ExtraReceivedForm item={item} onClose={() => setShowExtra(false)} onSave={(amount, note) => {
          update((s) => { s.receivableExtras.push({ id: uid(), loanId: item.id, month: todayKey(), amount, note, date: new Date().toISOString() }); });
          setShowExtra(false);
        }} />
      )}
    </div>
  );
}

function ExtraReceivedForm({ item, onClose, onSave }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  return (
    <div className="mk-modal-backdrop" onClick={onClose}>
      <div className="mk-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mk-modal-head">
          <div>বাড়তি ফেরত — {item.name}</div>
          <button onClick={onClose}><X size={18} /></button>
        </div>
        <div className="mk-subtle" style={{ marginBottom: 10 }}>নির্ধারিত ফেরতের বাইরে অতিরিক্ত যা পেয়েছেন, তা সরাসরি বকেয়া পাওনা থেকে কমে যাবে।</div>
        <label className="mk-label">অতিরিক্ত পরিমাণ</label>
        <input className="mk-input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="৳" autoFocus />
        <label className="mk-label">নোট (ঐচ্ছিক)</label>
        <input className="mk-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="যেমন: এককালীন ফেরত" />
        <button className="mk-btn-gold mk-full" disabled={!(Number(amount) > 0)} onClick={() => onSave(Number(amount), note)}>বকেয়া কমান</button>
      </div>
    </div>
  );
}

// ================= PAYMENTS TAB =================
function PaymentsTab({ state, update, month, setMonth, money, remainingOf }) {
  const rows = state.loans.map((loan) => {
    const rec = state.payments.find((p) => p.loanId === loan.id && p.month === month);
    return { loan, rec };
  });

  const setPaid = (loan, rec, amountPaid, shortfall, reason) => update((s) => {
    const idx = s.payments.findIndex((p) => p.loanId === loan.id && p.month === month);
    const data = { id: rec?.id || uid(), loanId: loan.id, month, amountDue: Number(loan.monthlyEMI || 0), amountPaid: Number(amountPaid) || 0, shortfall: !!shortfall, reason: reason || "", date: new Date().toISOString() };
    if (idx >= 0) s.payments[idx] = data; else s.payments.push(data);
  });

  const totalDue = state.loans.filter((l) => l.emiType !== "irregular").reduce((s, l) => s + Number(l.monthlyEMI || 0), 0);
  const totalPaid = rows.reduce((s, r) => s + (r.rec ? Number(r.rec.amountPaid || 0) : 0), 0);

  return (
    <div className="mk-tab-pad">
      <MonthPicker month={month} setMonth={setMonth} />
      {state.loans.length === 0 ? (
        <EmptyState icon={Receipt} title="ঋণ যোগ করুন প্রথমে" desc="পেমেন্ট ট্র্যাক করতে হলে আগে ঋণ যোগ করতে হবে।" />
      ) : (
        <>
          <div className="mk-card">
            {rows.map(({ loan, rec }) => (
              <PaymentRow key={loan.id} loan={loan} rec={rec} money={money} onSave={(amt, sf, reason) => setPaid(loan, rec, amt, sf, reason)} />
            ))}
          </div>
          <LedgerTotal label={`${monthLabel(month)} — মোট`} value={`${money(totalPaid)} / ${money(totalDue)}`} tone={totalPaid >= totalDue ? "mk-tone-good" : "mk-tone-warn"} />
        </>
      )}
    </div>
  );
}

function MonthPicker({ month, setMonth }) {
  return (
    <div className="mk-monthpicker">
      <button onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft size={18} /></button>
      <div className="mk-month-label">{monthLabel(month)}</div>
      <button onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight size={18} /></button>
    </div>
  );
}

function PaymentRow({ loan, rec, money, onSave }) {
  const irregular = loan.emiType === "irregular";
  const [amt, setAmt] = useState(rec ? rec.amountPaid : "");
  const [shortfall, setShortfall] = useState(rec?.shortfall || false);
  const [reason, setReason] = useState(rec?.reason || "");
  const [open, setOpen] = useState(false);

  useEffect(() => { setAmt(rec ? rec.amountPaid : ""); setShortfall(rec?.shortfall || false); setReason(rec?.reason || ""); }, [rec, loan.id]);

  const due = Number(loan.monthlyEMI || 0);
  const paidNum = Number(amt) || 0;
  let status, statusTone;
  if (irregular) {
    status = paidNum > 0 ? "পরিশোধ করা হয়েছে" : "এই মাসে দেননি";
    statusTone = paidNum > 0 ? "good" : "due";
  } else {
    status = !rec ? "বাকি" : paidNum >= due ? "পরিশোধিত" : paidNum > 0 ? "আংশিক" : "বাকি";
    statusTone = status === "পরিশোধিত" ? "good" : status === "আংশিক" ? "warn" : "due";
  }

  return (
    <div className="mk-payment-row">
      <div className="mk-payment-top" onClick={() => setOpen((o) => !o)}>
        <span className="mk-payment-name">{loan.name}</span>
        <span className={`mk-status mk-status-${statusTone}`}>{status}</span>
      </div>
      <div className="mk-payment-due">{irregular ? "কোনো নির্দিষ্ট কিস্তি নেই — ঐচ্ছিক পরিশোধ" : `নির্ধারিত: ${money(due)}`}</div>
      {open && (
        <div className="mk-payment-edit">
          <input className="mk-input" type="number" placeholder="কত পরিশোধ করেছেন" value={amt} onChange={(e) => setAmt(e.target.value)} />
          {!irregular && (
            <>
              <label className="mk-checkline">
                <input type="checkbox" checked={shortfall} onChange={(e) => setShortfall(e.target.checked)} />
                এই মাসে কম দিতে পেরেছি / দিতে পারব
              </label>
              {shortfall && <input className="mk-input" placeholder="কারণ (ঐচ্ছিক)" value={reason} onChange={(e) => setReason(e.target.value)} />}
            </>
          )}
          <button className="mk-btn-gold mk-full small" onClick={() => { onSave(amt, shortfall, reason); setOpen(false); }}><Check size={14} /> সংরক্ষণ</button>
        </div>
      )}
    </div>
  );
}

// ================= INCOME TAB =================
function IncomeTab({ state, update, month, setMonth, money, totalIncomeInMonth }) {
  const [showAdd, setShowAdd] = useState(false);
  const entries = state.incomes.filter((i) => i.month === month);

  const chartData = useMemo(() => {
    const arr = [];
    for (let i = 5; i >= 0; i--) {
      const m = shiftMonth(month, -i);
      arr.push({ label: shortLabel(m), total: state.incomes.filter((x) => x.month === m).reduce((s, x) => s + Number(x.amount || 0), 0) });
    }
    return arr;
  }, [state.incomes, month]);

  const removeEntry = (id) => update((s) => { s.incomes = s.incomes.filter((i) => i.id !== id); });

  return (
    <div className="mk-tab-pad">
      <MonthPicker month={month} setMonth={setMonth} />
      <div className="mk-card">
        <div className="mk-card-title">গত ৬ মাসের আয়</div>
        <ResponsiveContainer width="100%" height={140}>
          <BarChart data={chartData}>
            <CartesianGrid stroke="#25423F" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" stroke="#8FA3A0" fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke="#8FA3A0" fontSize={10} tickLine={false} axisLine={false} width={36} tickFormatter={(v) => v >= 1000 ? `${Math.round(v / 1000)}k` : v} />
            <Tooltip contentStyle={{ background: "#0F2624", border: "1px solid #2E4E4A", borderRadius: 10, fontFamily: "Hind Siliguri" }} formatter={(v) => money(v)} />
            <Bar dataKey="total" fill="#C9A24B" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mk-card">
        <div className="mk-card-title">{monthLabel(month)}-এর আয়ের উৎস</div>
        {entries.length === 0 && <div className="mk-subtle">এই মাসে এখনো কোনো আয় যোগ করা হয়নি।</div>}
        {entries.map((e) => (
          <div key={e.id} className="mk-swipe-row">
            <LedgerRow label={e.source} value={money(e.amount)} />
            <button className="mk-x" onClick={() => removeEntry(e.id)}><X size={14} /></button>
          </div>
        ))}
        <LedgerTotal label="মোট আয়" value={money(totalIncomeInMonth(month))} tone="mk-tone-good" />
      </div>

      <button className="mk-fab" onClick={() => setShowAdd(true)}><Plus size={20} /></button>
      {showAdd && (
        <IncomeForm month={month} onClose={() => setShowAdd(false)} onSave={(source, amount) => {
          update((s) => { s.incomes.push({ id: uid(), month, source, amount, date: new Date().toISOString() }); });
          setShowAdd(false);
        }} />
      )}
    </div>
  );
}

function IncomeForm({ month, onClose, onSave }) {
  const [source, setSource] = useState("");
  const [amount, setAmount] = useState("");
  return (
    <div className="mk-modal-backdrop" onClick={onClose}>
      <div className="mk-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mk-modal-head">
          <div>আয় যোগ করুন — {monthLabel(month)}</div>
          <button onClick={onClose}><X size={18} /></button>
        </div>
        <label className="mk-label">উৎস (কার কাছ থেকে)</label>
        <input className="mk-input" value={source} onChange={(e) => setSource(e.target.value)} placeholder="যেমন: বেতন, ফ্রিল্যান্স" autoFocus />
        <label className="mk-label">পরিমাণ</label>
        <input className="mk-input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="৳" />
        <button className="mk-btn-gold mk-full" disabled={!(source.trim() && Number(amount) > 0)} onClick={() => onSave(source.trim(), Number(amount))}>সংরক্ষণ করুন</button>
      </div>
    </div>
  );
}

// ================= SAVINGS & PLAN TAB =================
function SavingsPlanTab({ state, update, money, totalSavings, incomesInMonth, totalDueInMonth }) {
  const [showAdd, setShowAdd] = useState(false);
  const [view, setView] = useState("general"); // 'general' | 'emergency'
  const [goalInput, setGoalInput] = useState(state.meta.generalGoal || 0);
  const [rangeStart, setRangeStart] = useState(todayKey());
  const [rangeEnd, setRangeEnd] = useState(shiftMonth(todayKey(), 2));

  useEffect(() => {
    setGoalInput(view === "general" ? (state.meta.generalGoal || 0) : (state.meta.emergencyGoal || 0));
  }, [view, state.meta.generalGoal, state.meta.emergencyGoal]);

  const entries = state.savings.filter((s) => (s.type || "general") === view);
  const viewTotal = entries.reduce((s, x) => s + Number(x.amount || 0), 0);
  const goal = view === "general" ? (state.meta.generalGoal || 0) : (state.meta.emergencyGoal || 0);
  const pct = goal > 0 ? Math.min(100, Math.round((viewTotal / goal) * 100)) : 0;

  const removeSaving = (id) => update((s) => { s.savings = s.savings.filter((x) => x.id !== id); });
  const saveGoal = () => update((s) => {
    if (view === "general") s.meta.generalGoal = Number(goalInput) || 0;
    else s.meta.emergencyGoal = Number(goalInput) || 0;
  });

  const generalTotal = state.savings.filter((s) => (s.type || "general") === "general").reduce((s, x) => s + Number(x.amount || 0), 0);
  const emergencyTotal = state.savings.filter((s) => s.type === "emergency").reduce((s, x) => s + Number(x.amount || 0), 0);

  const planMonths = useMemo(() => {
    const n = monthsBetween(rangeStart, rangeEnd);
    if (n < 0 || n > 24) return [];
    const arr = [];
    for (let i = 0; i <= n; i++) {
      const m = shiftMonth(rangeStart, i);
      const income = incomesInMonth(m).reduce((s, x) => s + Number(x.amount || 0), 0);
      const due = totalDueInMonth(m);
      arr.push({ m, income, due, actual: income > 0 });
    }
    return arr;
  }, [rangeStart, rangeEnd, state.incomes, state.loans]);

  const avgIncome = useMemo(() => {
    const vals = state.incomes.reduce((acc, x) => { acc[x.month] = (acc[x.month] || 0) + Number(x.amount || 0); return acc; }, {});
    const nums = Object.values(vals);
    return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
  }, [state.incomes]);

  const planTotals = planMonths.reduce((acc, r) => {
    const income = r.actual ? r.income : avgIncome;
    acc.income += income; acc.due += r.due; return acc;
  }, { income: 0, due: 0 });

  return (
    <div className="mk-tab-pad">
      <div className="mk-segmented mk-segmented-wide">
        <button type="button" className={view === "general" ? "mk-seg-active" : ""} onClick={() => setView("general")}><PiggyBank size={14} /> সাধারণ সঞ্চয়</button>
        <button type="button" className={view === "emergency" ? "mk-seg-active" : ""} onClick={() => setView("emergency")}><Shield size={14} /> জরুরি তহবিল</button>
      </div>

      <div className="mk-card mk-jar-card">
        <div className="mk-card-title">{view === "general" ? "সঞ্চয় জার" : "জরুরি তহবিল জার"}</div>
        <div className="mk-jar-wrap">
          <svg viewBox="0 0 100 130" className="mk-jar-svg">
            <rect x="10" y="10" width="80" height="110" rx="14" fill="none" stroke="#C9A24B" strokeWidth="2" />
            <clipPath id={`jarClip-${view}`}><rect x="12" y="12" width="76" height="106" rx="12" /></clipPath>
            <rect x="12" y={12 + 106 * (1 - pct / 100)} width="76" height={106 * (pct / 100)} fill={view === "general" ? "#4FD1A5" : "#E17A6B"} opacity="0.75" clipPath={`url(#jarClip-${view})`} />
            <rect x="30" y="2" width="40" height="10" rx="3" fill="#C9A24B" />
          </svg>
          <div className="mk-jar-text">
            <div className="mk-jar-amount">{money(viewTotal)}</div>
            <div className="mk-subtle">লক্ষ্য: {money(goal)} ({pct}%)</div>
          </div>
        </div>
        <div className="mk-btnrow">
          <input className="mk-input" style={{ flex: 1 }} type="number" value={goalInput} onChange={(e) => setGoalInput(e.target.value)} />
          <button className="mk-chip" onClick={saveGoal}><Target size={14} /> লক্ষ্য সেট</button>
        </div>
      </div>

      <div className="mk-card">
        <div className="mk-card-title">{view === "general" ? "সঞ্চয়ের হিসাব" : "জরুরি তহবিলের হিসাব"}</div>
        {entries.length === 0 && <div className="mk-subtle">এখনো কোনো এন্ট্রি যোগ করা হয়নি।</div>}
        {[...entries].reverse().map((s) => (
          <div key={s.id} className="mk-swipe-row">
            <LedgerRow label={`${monthLabel(s.month)}${s.note ? " — " + s.note : ""}`} value={money(s.amount)} />
            <button className="mk-x" onClick={() => removeSaving(s.id)}><X size={14} /></button>
          </div>
        ))}
        <LedgerTotal label="মোট সঞ্চয় (উভয় মিলিয়ে)" value={money(generalTotal + emergencyTotal)} tone="mk-tone-good" />
      </div>

      <div className="mk-card">
        <div className="mk-card-title">সময়-ভিত্তিক পরিকল্পনা</div>
        <div className="mk-subtle" style={{ marginBottom: 8 }}>একটি সময়কাল বাছুন — আয় ও ঋণের কিস্তি মিলিয়ে দেখুন প্রতি মাসে কেমন দাঁড়াচ্ছে।</div>
        <div className="mk-btnrow">
          <select className="mk-input" value={rangeStart} onChange={(e) => setRangeStart(e.target.value)}>
            {monthOptions().map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
          <select className="mk-input" value={rangeEnd} onChange={(e) => setRangeEnd(e.target.value)}>
            {monthOptions().map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
        </div>
        {planMonths.map((r) => {
          const income = r.actual ? r.income : avgIncome;
          const bal = income - r.due;
          return (
            <div key={r.m} className="mk-plan-row">
              <span className="mk-plan-month">{monthLabel(r.m)}</span>
              <span className="mk-plan-detail">আয়: {money(income)}{!r.actual && " (প্রাক্কলিত)"} · কিস্তি: {money(r.due)}</span>
              <span className={`mk-plan-balance ${bal >= 0 ? "good" : "bad"}`}>{bal >= 0 ? "+" : ""}{money(bal)}</span>
            </div>
          );
        })}
        {planMonths.length > 0 && (
          <LedgerTotal label="সামগ্রিক" value={`${planTotals.income >= planTotals.due ? "উদ্বৃত্ত" : "ঘাটতি"} ${money(Math.abs(planTotals.income - planTotals.due))}`} tone={planTotals.income >= planTotals.due ? "mk-tone-good" : "mk-tone-warn"} />
        )}
      </div>

      <button className="mk-fab" onClick={() => setShowAdd(true)}><Plus size={20} /></button>
      {showAdd && (
        <SavingForm defaultType={view} onClose={() => setShowAdd(false)} onSave={(amount, note, m, type) => {
          update((s) => { s.savings.push({ id: uid(), month: m, amount, note, type, date: new Date().toISOString() }); });
          setShowAdd(false);
        }} />
      )}
    </div>
  );
}
function monthOptions() {
  const arr = [];
  for (let i = -6; i <= 12; i++) arr.push(shiftMonth(todayKey(), i));
  return arr;
}

// ================= CASH ON HAND TAB =================
function CashTab({ state, update, money }) {
  const [showStart, setShowStart] = useState(false);
  const [showMisc, setShowMisc] = useState(false);
  const [showReconcile, setShowReconcile] = useState(false);
  const [thresholdInput, setThresholdInput] = useState(state.cash.lowThreshold || 0);

  const startingMonth = useMemo(() => {
    if (state.cash.startingMonth) return state.cash.startingMonth;
    const allMonths = [
      ...state.incomes.map((x) => x.month), ...state.payments.map((x) => x.month), ...state.extras.map((x) => x.month),
      ...state.receivablePayments.map((x) => x.month), ...state.receivableExtras.map((x) => x.month),
      ...state.savings.map((x) => x.month), ...state.miscEntries.map((x) => x.month),
    ];
    return allMonths.length ? [...allMonths].sort()[0] : todayKey();
  }, [state.cash.startingMonth, state.incomes, state.payments, state.extras, state.receivablePayments, state.receivableExtras, state.savings, state.miscEntries]);

  const monthlyNet = (m) => {
    const incomeIn = state.incomes.filter((x) => x.month === m).reduce((s, x) => s + Number(x.amount || 0), 0);
    const receivableIn = state.receivablePayments.filter((x) => x.month === m).reduce((s, x) => s + Number(x.amountPaid || 0), 0)
      + state.receivableExtras.filter((x) => x.month === m).reduce((s, x) => s + Number(x.amount || 0), 0);
    const loanOut = state.payments.filter((x) => x.month === m).reduce((s, x) => s + Number(x.amountPaid || 0), 0)
      + state.extras.filter((x) => x.month === m).reduce((s, x) => s + Number(x.amount || 0), 0);
    const savingsOut = state.savings.filter((x) => x.month === m).reduce((s, x) => s + Number(x.amount || 0), 0);
    const miscIn = state.miscEntries.filter((x) => x.month === m && x.type === "income").reduce((s, x) => s + Number(x.amount || 0), 0);
    const miscOut = state.miscEntries.filter((x) => x.month === m && x.type === "expense").reduce((s, x) => s + Number(x.amount || 0), 0);
    const reconcileAdj = state.reconciliations.filter((x) => x.month === m).reduce((s, x) => s + Number(x.diff || 0), 0);
    return { incomeIn, receivableIn, loanOut, savingsOut, miscIn, miscOut, reconcileAdj, net: incomeIn + receivableIn - loanOut - savingsOut + miscIn - miscOut + reconcileAdj };
  };

  const monthsList = useMemo(() => {
    const n = Math.max(0, monthsBetween(startingMonth, todayKey()));
    const arr = [];
    for (let i = 0; i <= n; i++) arr.push(shiftMonth(startingMonth, i));
    return arr;
  }, [startingMonth]);

  const cashBalance = useMemo(() => {
    let bal = Number(state.cash.startingBalance || 0);
    monthsList.forEach((m) => { bal += monthlyNet(m).net; });
    return bal;
  }, [monthsList, state.incomes, state.payments, state.extras, state.receivablePayments, state.receivableExtras, state.savings, state.miscEntries, state.reconciliations, state.cash.startingBalance]);

  const chartData = useMemo(() => {
    let running = Number(state.cash.startingBalance || 0);
    const last8 = monthsList.slice(-8);
    const before = monthsList.slice(0, monthsList.length - last8.length);
    before.forEach((m) => { running += monthlyNet(m).net; });
    return last8.map((m) => { running += monthlyNet(m).net; return { label: shortLabel(m), balance: running }; });
  }, [monthsList, state.incomes, state.payments, state.extras, state.receivablePayments, state.receivableExtras, state.savings, state.miscEntries, state.reconciliations, state.cash.startingBalance]);

  const lowBalance = cashBalance < Number(state.cash.lowThreshold || 0);

  const removeMisc = (id) => update((s) => { s.miscEntries = s.miscEntries.filter((x) => x.id !== id); });
  const removeReconcile = (id) => update((s) => { s.reconciliations = s.reconciliations.filter((x) => x.id !== id); });
  const saveThreshold = () => update((s) => { s.cash.lowThreshold = Number(thresholdInput) || 0; });

  const recentMisc = [...state.miscEntries].reverse().slice(0, 20);
  const recentMonths = [...monthsList].reverse().slice(0, 6);

  return (
    <div className="mk-tab-pad">
      <div className={`mk-hero ${lowBalance ? "mk-hero-warn" : ""}`}>
        <div className="mk-hero-label">হাতে থাকা ক্যাশ (ঋণ ও সঞ্চয়ের পর)</div>
        <div className="mk-hero-number">{cashBalance < 0 ? "-" : ""}{money(Math.abs(cashBalance))}</div>
        <div className="mk-hero-rule" />
        {lowBalance ? (
          <div className="mk-low-balance-warn"><AlertTriangle size={14} /> ব্যালেন্স আপনার নির্ধারিত সীমার নিচে নেমে গেছে</div>
        ) : (
          <div className="mk-hero-meta"><span>হিসাব ধরা হয়েছে {monthLabel(startingMonth)} থেকে</span></div>
        )}
      </div>

      <div className="mk-btnrow">
        <button className="mk-chip" onClick={() => setShowStart(true)}><Wallet size={14} /> শুরুর ব্যালেন্স</button>
        <button className="mk-chip" onClick={() => setShowReconcile(true)}><Check size={14} /> হিসাব মেলান</button>
      </div>

      <div className="mk-card">
        <div className="mk-card-title">ব্যালেন্সের গ্রাফ</div>
        <ResponsiveContainer width="100%" height={160}>
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="gCash" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4FD1A5" stopOpacity={0.5} />
                <stop offset="100%" stopColor="#4FD1A5" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#25423F" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" stroke="#8FA3A0" fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke="#8FA3A0" fontSize={10} tickLine={false} axisLine={false} width={40} tickFormatter={(v) => Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : v} />
            <Tooltip contentStyle={{ background: "#0F2624", border: "1px solid #2E4E4A", borderRadius: 10, fontFamily: "Hind Siliguri" }} formatter={(v) => money(v)} />
            <Area type="monotone" dataKey="balance" stroke="#4FD1A5" fill="url(#gCash)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mk-card">
        <div className="mk-card-title">মাসভিত্তিক ক্যাশ-ফ্লো</div>
        {recentMonths.map((m) => {
          const d = monthlyNet(m);
          return (
            <div key={m} className="mk-plan-row">
              <span className="mk-plan-month">{monthLabel(m)}</span>
              <span className="mk-plan-detail">
                আয়+ফেরত: {money(d.incomeIn + d.receivableIn)} · ঋণ পরিশোধ: {money(d.loanOut)} · সঞ্চয়: {money(d.savingsOut)}
                {(d.miscIn || d.miscOut) ? ` · অন্যান্য: ${d.miscIn - d.miscOut >= 0 ? "+" : ""}${money(d.miscIn - d.miscOut)}` : ""}
              </span>
              <span className={`mk-plan-balance ${d.net >= 0 ? "good" : "bad"}`}>{d.net >= 0 ? "+" : ""}{money(d.net)}</span>
            </div>
          );
        })}
      </div>

      <div className="mk-card">
        <div className="mk-card-title">অন্যান্য খরচ/আয়</div>
        <div className="mk-subtle" style={{ marginBottom: 8 }}>বাজার, ভাড়া, বা যেকোনো টুকিটাকি হিসাব — যা ঋণ, সঞ্চয় বা বেতনের তালিকায় পড়ে না, কিন্তু ক্যাশে প্রভাব ফেলে।</div>
        {recentMisc.length === 0 && <div className="mk-subtle">এখনো কোনো এন্ট্রি নেই।</div>}
        {recentMisc.map((m) => (
          <div key={m.id} className="mk-swipe-row">
            <LedgerRow label={`${monthLabel(m.month)}${m.note ? " — " + m.note : ""}`} value={`${m.type === "expense" ? "-" : "+"}${money(m.amount)}`} />
            <button className="mk-x" onClick={() => removeMisc(m.id)}><X size={14} /></button>
          </div>
        ))}
      </div>

      <div className="mk-card">
        <div className="mk-card-title">কম ব্যালেন্সের সতর্কতা সীমা</div>
        <div className="mk-subtle" style={{ marginBottom: 8 }}>ব্যালেন্স এর নিচে নামলে উপরে লাল সতর্কতা দেখাবে।</div>
        <div className="mk-btnrow">
          <input className="mk-input" style={{ flex: 1 }} type="number" value={thresholdInput} onChange={(e) => setThresholdInput(e.target.value)} />
          <button className="mk-chip" onClick={saveThreshold}><Target size={14} /> সীমা সেট</button>
        </div>
      </div>

      {state.reconciliations.length > 0 && (
        <div className="mk-card">
          <div className="mk-card-title">হিসাব মেলানোর ইতিহাস</div>
          {[...state.reconciliations].reverse().map((r) => (
            <div key={r.id} className="mk-swipe-row">
              <LedgerRow label={`${monthLabel(r.month)} — প্রকৃত ব্যালেন্স ${money(r.actualBalance)}`} value={`${r.diff >= 0 ? "+" : ""}${money(r.diff)}`} sub="সমন্বয়" />
              <button className="mk-x" onClick={() => removeReconcile(r.id)}><X size={14} /></button>
            </div>
          ))}
        </div>
      )}

      <button className="mk-fab" onClick={() => setShowMisc(true)}><Plus size={20} /></button>

      {showStart && (
        <StartingBalanceForm current={state.cash} onClose={() => setShowStart(false)} onSave={(bal, m) => {
          update((s) => { s.cash.startingBalance = bal; s.cash.startingMonth = m; });
          setShowStart(false);
        }} />
      )}
      {showMisc && (
        <MiscEntryForm onClose={() => setShowMisc(false)} onSave={(type, amount, note, m) => {
          update((s) => { s.miscEntries.push({ id: uid(), type, amount, note, month: m, date: new Date().toISOString() }); });
          setShowMisc(false);
        }} />
      )}
      {showReconcile && (
        <ReconcileForm current={cashBalance} money={money} onClose={() => setShowReconcile(false)} onSave={(actual) => {
          const diff = actual - cashBalance;
          update((s) => { s.reconciliations.push({ id: uid(), month: todayKey(), actualBalance: actual, diff, date: new Date().toISOString() }); });
          setShowReconcile(false);
        }} />
      )}
    </div>
  );
}

function StartingBalanceForm({ current, onClose, onSave }) {
  const [bal, setBal] = useState(current.startingBalance || 0);
  const [m, setM] = useState(current.startingMonth || todayKey());
  return (
    <div className="mk-modal-backdrop" onClick={onClose}>
      <div className="mk-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mk-modal-head">
          <div>শুরুর ব্যালেন্স</div>
          <button onClick={onClose}><X size={18} /></button>
        </div>
        <div className="mk-subtle" style={{ marginBottom: 10 }}>যে মাস থেকে হিসাব শুরু করতে চান, সেই মাসের শুরুতে হাতে বা ব্যাংকে কত টাকা ছিল তা বসান — এর আগের কোনো লেনদেন হিসাবে ধরা হবে না।</div>
        <label className="mk-label">মাস</label>
        <select className="mk-input" value={m} onChange={(e) => setM(e.target.value)}>
          {monthOptions().map((k) => <option key={k} value={k}>{monthLabel(k)}</option>)}
        </select>
        <label className="mk-label">ব্যালেন্স</label>
        <input className="mk-input" type="number" value={bal} onChange={(e) => setBal(e.target.value)} placeholder="৳" autoFocus />
        <button className="mk-btn-gold mk-full" onClick={() => onSave(Number(bal) || 0, m)}>সংরক্ষণ করুন</button>
      </div>
    </div>
  );
}

function MiscEntryForm({ onClose, onSave }) {
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [m, setM] = useState(todayKey());
  return (
    <div className="mk-modal-backdrop" onClick={onClose}>
      <div className="mk-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mk-modal-head">
          <div>অন্যান্য খরচ/আয়</div>
          <button onClick={onClose}><X size={18} /></button>
        </div>
        <div className="mk-segmented">
          <button type="button" className={type === "expense" ? "mk-seg-active" : ""} onClick={() => setType("expense")}>খরচ</button>
          <button type="button" className={type === "income" ? "mk-seg-active" : ""} onClick={() => setType("income")}>আয়</button>
        </div>
        <label className="mk-label">মাস</label>
        <select className="mk-input" value={m} onChange={(e) => setM(e.target.value)}>
          {monthOptions().map((k) => <option key={k} value={k}>{monthLabel(k)}</option>)}
        </select>
        <label className="mk-label">পরিমাণ</label>
        <input className="mk-input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="৳" autoFocus />
        <label className="mk-label">নোট (ঐচ্ছিক)</label>
        <input className="mk-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="যেমন: বাজার খরচ" />
        <button className="mk-btn-gold mk-full" disabled={!(Number(amount) > 0)} onClick={() => onSave(type, Number(amount), note, m)}>সংরক্ষণ করুন</button>
      </div>
    </div>
  );
}

function ReconcileForm({ current, money, onClose, onSave }) {
  const [actual, setActual] = useState("");
  const diff = actual !== "" ? Number(actual) - current : null;
  return (
    <div className="mk-modal-backdrop" onClick={onClose}>
      <div className="mk-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mk-modal-head">
          <div>হিসাব মেলান</div>
          <button onClick={onClose}><X size={18} /></button>
        </div>
        <div className="mk-subtle" style={{ marginBottom: 10 }}>অ্যাপ অনুযায়ী হিসাব: {money(current)}। বাস্তবে হাতে/ব্যাংকে যা আছে তা বসান, বাকিটা নিজে থেকেই সমন্বয় হয়ে যাবে।</div>
        <label className="mk-label">প্রকৃত ব্যালেন্স</label>
        <input className="mk-input" type="number" value={actual} onChange={(e) => setActual(e.target.value)} placeholder="৳" autoFocus />
        {diff !== null && (
          <div className="mk-subtle" style={{ marginTop: 6 }}>সমন্বয় হবে: {diff >= 0 ? "+" : ""}{money(diff)}</div>
        )}
        <button className="mk-btn-gold mk-full" disabled={actual === ""} onClick={() => onSave(Number(actual) || 0)}>নিশ্চিত করুন</button>
      </div>
    </div>
  );
}

function SavingForm({ onClose, onSave, defaultType }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [m, setM] = useState(todayKey());
  const [type, setType] = useState(defaultType || "general");
  return (
    <div className="mk-modal-backdrop" onClick={onClose}>
      <div className="mk-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mk-modal-head">
          <div>এন্ট্রি যোগ করুন</div>
          <button onClick={onClose}><X size={18} /></button>
        </div>
        <label className="mk-label">ধরন</label>
        <div className="mk-segmented">
          <button type="button" className={type === "general" ? "mk-seg-active" : ""} onClick={() => setType("general")}>সাধারণ সঞ্চয়</button>
          <button type="button" className={type === "emergency" ? "mk-seg-active" : ""} onClick={() => setType("emergency")}>জরুরি তহবিল</button>
        </div>
        <label className="mk-label">মাস</label>
        <select className="mk-input" value={m} onChange={(e) => setM(e.target.value)}>
          {monthOptions().map((k) => <option key={k} value={k}>{monthLabel(k)}</option>)}
        </select>
        <label className="mk-label">পরিমাণ</label>
        <input className="mk-input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="৳" autoFocus />
        <label className="mk-label">নোট (ঐচ্ছিক)</label>
        <input className="mk-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="যেমন: ঈদ বোনাস থেকে" />
        <button className="mk-btn-gold mk-full" disabled={!(Number(amount) > 0)} onClick={() => onSave(Number(amount), note, m, type)}>সংরক্ষণ করুন</button>
      </div>
    </div>
  );
}

// ================= MONTHLY PLAN TAB =================
function PlanTab({ state, update, money, totalDueInMonth, totalIncomeInMonth, totalPaidInMonth, savingsInMonth }) {
  const [month, setMonth] = useState(todayKey());
  const plan = state.plans[month] || null;

  const [income, setIncome] = useState(plan?.targetIncome ?? "");
  const [repayment, setRepayment] = useState(plan?.targetRepayment ?? "");
  const [savingsTarget, setSavingsTarget] = useState(plan?.targetSavings ?? "");

  useEffect(() => {
    const p = state.plans[month] || null;
    setIncome(p?.targetIncome ?? "");
    setRepayment(p?.targetRepayment ?? "");
    setSavingsTarget(p?.targetSavings ?? "");
  }, [month]);

  const suggestDefaults = () => {
    let incomeGuess = 0;
    for (let i = 1; i <= 3; i++) {
      const v = totalIncomeInMonth(shiftMonth(month, -i));
      if (v > 0) { incomeGuess = v; break; }
    }
    let savingsGuess = 0;
    for (let i = 1; i <= 6; i++) {
      const p = state.plans[shiftMonth(month, -i)];
      if (p && p.targetSavings) { savingsGuess = p.targetSavings; break; }
    }
    setIncome(incomeGuess);
    setRepayment(totalDueInMonth(month));
    setSavingsTarget(savingsGuess);
  };

  const save = () => update((s) => {
    s.plans[month] = {
      targetIncome: Number(income) || 0,
      targetRepayment: Number(repayment) || 0,
      targetSavings: Number(savingsTarget) || 0,
    };
  });

  const plannedLeftover = (Number(income) || 0) - (Number(repayment) || 0) - (Number(savingsTarget) || 0);

  const actualIncome = totalIncomeInMonth(month);
  const actualRepaid = totalPaidInMonth(month);
  const actualSaved = savingsInMonth(month);
  const actualLeftover = actualIncome - actualRepaid - actualSaved;

  return (
    <div className="mk-tab-pad">
      <MonthPicker month={month} setMonth={setMonth} />

      <div className="mk-card">
        <div className="mk-row-between">
          <div className="mk-card-title" style={{ marginBottom: 0 }}>{monthLabel(month)}-এর পরিকল্পনা</div>
          <button className="mk-chip" onClick={suggestDefaults}><Sparkles size={14} /> ডিফল্ট বসান</button>
        </div>
        <label className="mk-label">এই মাসে কত আয় হওয়ার কথা</label>
        <input className="mk-input" type="number" value={income} onChange={(e) => setIncome(e.target.value)} placeholder="৳" />
        <label className="mk-label">এই মাসে কত ঋণ শোধ করার কথা</label>
        <input className="mk-input" type="number" value={repayment} onChange={(e) => setRepayment(e.target.value)} placeholder="৳" />
        <label className="mk-label">এই মাসে কত সঞ্চয় করার কথা</label>
        <input className="mk-input" type="number" value={savingsTarget} onChange={(e) => setSavingsTarget(e.target.value)} placeholder="৳" />
        <button className="mk-btn-gold mk-full" onClick={save}>পরিকল্পনা সংরক্ষণ করুন</button>
      </div>

      <div className="mk-hero">
        <div className="mk-hero-label">পরিকল্পনা অনুযায়ী মাস শেষে হাতে থাকবে</div>
        <div className="mk-hero-number">{plannedLeftover < 0 ? "-" : ""}{money(Math.abs(plannedLeftover))}</div>
        <div className="mk-hero-rule" />
        <div className="mk-hero-meta">
          <span>আয় {money(Number(income) || 0)}</span>
          <span className="mk-dot" />
          <span>ঋণ {money(Number(repayment) || 0)}</span>
          <span className="mk-dot" />
          <span>সঞ্চয় {money(Number(savingsTarget) || 0)}</span>
        </div>
      </div>

      {plan && (
        <div className="mk-card">
          <div className="mk-card-title">এখন পর্যন্ত প্রকৃত অগ্রগতি</div>
          <PlanCompareRow label="আয়" planned={plan.targetIncome} actual={actualIncome} money={money} />
          <PlanCompareRow label="ঋণ পরিশোধ" planned={plan.targetRepayment} actual={actualRepaid} money={money} />
          <PlanCompareRow label="সঞ্চয়" planned={plan.targetSavings} actual={actualSaved} money={money} />
          <LedgerTotal
            label="প্রকৃত হাতে থাকবে"
            value={`${actualLeftover < 0 ? "-" : ""}${money(Math.abs(actualLeftover))}`}
            tone={actualLeftover >= plannedLeftover ? "mk-tone-good" : "mk-tone-warn"}
          />
        </div>
      )}
    </div>
  );
}

function PlanCompareRow({ label, planned, actual, money }) {
  const p = Number(planned) || 0;
  const a = Number(actual) || 0;
  const onTrack = a >= p;
  return (
    <div className="mk-ledger-row">
      <span className="mk-ledger-label">{label}</span>
      <span className="mk-ledger-leader" />
      <span className="mk-ledger-value">{money(a)} <span className="mk-plan-of">/ {money(p)}</span></span>
      <span className="mk-ledger-sub">{onTrack ? "ঠিক আছে ✓" : "পিছিয়ে"}</span>
    </div>
  );
}

// ================= STYLES =================
const FONT_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Tiro+Bangla&family=Hind+Siliguri:wght@400;500;600;700&display=swap');

.mk-root {
  min-height: 100vh;
  background: #081716;
  display: flex;
  justify-content: center;
  font-family: 'Hind Siliguri', sans-serif;
  padding: 16px 0;
}
.mk-loading { align-items: center; }
.mk-spinner { width: 28px; height: 28px; border: 3px solid #2E4E4A; border-top-color: #C9A24B; border-radius: 50%; animation: mkspin 0.8s linear infinite; }
@keyframes mkspin { to { transform: rotate(360deg); } }

.mk-phone {
  width: 100%;
  max-width: 430px;
  min-height: 92vh;
  background: #0D2321;
  border: 1px solid #1E3D3A;
  border-radius: 28px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 30px 60px -20px rgba(0,0,0,0.6);
  position: relative;
}
.mk-topbar { padding: 22px 20px 14px; border-bottom: 1px solid #1E3D3A; }
.mk-topbar-row { display: flex; justify-content: space-between; align-items: flex-start; }
.mk-topbar-actions { display: flex; gap: 8px; }
.mk-report-btn { background: #163732; border: 1px solid #26504A; color: #C9A24B; width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
.mk-subtab-wrap { padding: 16px 16px 0; }
.mk-brand { font-family: 'Tiro Bangla', serif; font-size: 22px; color: #F2ECD9; letter-spacing: 0.3px; }
.mk-tagline { font-size: 12px; color: #7FA39B; margin-top: 2px; }

.mk-content { flex: 1; overflow-y: auto; }
.mk-tab-pad { padding: 16px; padding-bottom: 90px; }

.mk-bottomnav {
  position: absolute; bottom: 0; left: 0; right: 0;
  display: flex; background: #0A1D1B; border-top: 1px solid #1E3D3A;
  padding: 8px 6px 12px;
}
.mk-navbtn {
  flex: 1; background: none; border: none; color: #6C8A85; display: flex; flex-direction: column;
  align-items: center; gap: 2px; font-size: 9.5px; font-family: 'Hind Siliguri', sans-serif; padding: 6px 0; cursor: pointer;
}
.mk-navbtn-active { color: #C9A24B; }

.mk-hero {
  background: linear-gradient(160deg, #123330, #0D2624);
  border: 1px solid #21473F;
  border-radius: 18px; padding: 20px; margin-bottom: 16px;
}
.mk-hero-warn { background: linear-gradient(160deg, #3A211C, #2B1512) !important; border-color: #6B3A34 !important; }
.mk-low-balance-warn { display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: #E8A18E; margin-top: 2px; }
.mk-hero-label { font-size: 12.5px; color: #8FB3AC; }
.mk-hero-number { font-family: 'Tiro Bangla', serif; font-size: 34px; color: #F5EFDD; margin-top: 4px; font-variant-numeric: tabular-nums; }
.mk-hero-rule { height: 4px; width: 64px; margin: 10px 0 8px; border-top: 2px solid #C9A24B; border-bottom: 2px solid #C9A24B; }
.mk-hero-meta { display: flex; align-items: center; gap: 8px; font-size: 12px; color: #9FC2BA; flex-wrap: wrap; }
.mk-dot { width: 3px; height: 3px; border-radius: 50%; background: #4A6B65; }

.mk-progress-track { height: 8px; background: #133430; border-radius: 8px; margin-top: 12px; overflow: hidden; }
.mk-progress-track.thin { height: 5px; margin-top: 8px; }
.mk-progress-fill { height: 100%; background: linear-gradient(90deg, #C9A24B, #E8C978); border-radius: 8px; }
.mk-progress-fill.mint { background: linear-gradient(90deg, #2E8F6C, #4FD1A5); }

.mk-card { background: #102C29; border: 1px solid #1E3D3A; border-radius: 16px; padding: 16px; margin-bottom: 14px; }
.mk-card-title { font-family: 'Tiro Bangla', serif; font-size: 15px; color: #E7DFC7; margin-bottom: 10px; }

.mk-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px; }
.mk-stat { border-radius: 14px; padding: 12px 14px; border: 1px solid #1E3D3A; }
.mk-stat-mint { background: rgba(79,209,165,0.08); }
.mk-stat-gold { background: rgba(201,162,75,0.09); }
.mk-stat-label { font-size: 11px; color: #8FB3AC; }
.mk-stat-value { font-family: 'Tiro Bangla', serif; font-size: 18px; color: #F2ECD9; margin-top: 3px; font-variant-numeric: tabular-nums; }

.mk-ledger-row { display: flex; align-items: baseline; padding: 7px 0; border-bottom: 1px dashed #1E3D3A; gap: 6px; }
.mk-ledger-row:last-child { border-bottom: none; }
.mk-ledger-label { font-size: 13.5px; color: #D8D2BC; white-space: nowrap; }
.mk-ledger-leader { flex: 1; border-bottom: 1px dotted #3A5A55; margin: 0 6px; transform: translateY(-3px); }
.mk-ledger-value { font-size: 13.5px; color: #F2ECD9; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.mk-ledger-sub { font-size: 10.5px; color: #7FA39B; white-space: nowrap; }
.mk-plan-of { font-size: 11.5px; color: #7FA39B; font-weight: 400; }

.mk-total { display: flex; justify-content: space-between; align-items: center; padding: 12px 4px 6px; margin-top: 4px; border-top: 3px double #C9A24B; }
.mk-total-label { font-size: 13px; color: #C7D9D4; font-weight: 600; }
.mk-total-value { font-family: 'Tiro Bangla', serif; font-size: 17px; color: #F5EFDD; }
.mk-tone-good .mk-total-value { color: #6FE0B5; }
.mk-tone-warn .mk-total-value { color: #F0B45A; }

.mk-empty { text-align: center; padding: 40px 20px; }
.mk-empty-icon { width: 52px; height: 52px; border-radius: 50%; background: #163732; color: #C9A24B; display: flex; align-items: center; justify-content: center; margin: 0 auto 14px; }
.mk-empty-title { font-family: 'Tiro Bangla', serif; font-size: 16px; color: #E7DFC7; margin-bottom: 6px; }
.mk-empty-desc { font-size: 13px; color: #8FB3AC; margin-bottom: 16px; line-height: 1.5; }

.mk-btn-gold { background: linear-gradient(180deg, #DDB967, #C9A24B); color: #10251F; border: none; border-radius: 12px; padding: 11px 18px; font-family: 'Hind Siliguri', sans-serif; font-weight: 600; font-size: 14px; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; justify-content: center; }
.mk-btn-gold:disabled { opacity: 0.4; cursor: not-allowed; }
.mk-btn-gold.mk-full { width: 100%; margin-top: 6px; }
.mk-btn-gold.small { padding: 8px 14px; font-size: 13px; }

.mk-row-between { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.mk-subtle { font-size: 12px; color: #7FA39B; line-height: 1.5; }

.mk-btnrow { display: flex; gap: 8px; margin-bottom: 14px; flex-wrap: wrap; }
.mk-chip { background: #163732; border: 1px solid #26504A; color: #CFE3DE; font-size: 12px; padding: 7px 12px; border-radius: 999px; display: inline-flex; align-items: center; gap: 5px; cursor: pointer; font-family: 'Hind Siliguri', sans-serif; }
.mk-chip-flame { border-color: #6B4A24; color: #E8C978; }

.mk-loan-card { background: #102C29; border: 1px solid #1E3D3A; border-radius: 16px; padding: 14px; margin-bottom: 12px; }
.mk-loan-top { display: flex; align-items: center; gap: 10px; }
.mk-priority-badge { width: 24px; height: 24px; border-radius: 50%; background: #1B403B; color: #C9A24B; font-size: 12px; display: flex; align-items: center; justify-content: center; font-weight: 700; flex-shrink: 0; }
.mk-priority-input { width: 34px; height: 28px; border-radius: 8px; background: #1B403B; color: #C9A24B; border: 1px solid #2E5C54; text-align: center; font-size: 13px; font-weight: 700; flex-shrink: 0; font-family: 'Hind Siliguri', sans-serif; }
.mk-priority-input::-webkit-inner-spin-button { opacity: 1; }

.mk-segmented { display: flex; background: #0A211E; border: 1px solid #245049; border-radius: 12px; padding: 3px; margin-bottom: 10px; gap: 3px; }
.mk-segmented-wide { margin-bottom: 14px; }
.mk-segmented button { flex: 1; background: none; border: none; color: #8FB3AC; font-size: 12.5px; padding: 9px 6px; border-radius: 9px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 5px; font-family: 'Hind Siliguri', sans-serif; }
.mk-segmented .mk-seg-active { background: linear-gradient(180deg, #DDB967, #C9A24B); color: #10251F; font-weight: 600; }

.mk-report-modal { max-height: 88%; }
.mk-report-text { background: #0A211E; border: 1px solid #245049; border-radius: 12px; padding: 14px; font-size: 12px; color: #D8D2BC; line-height: 1.7; white-space: pre-wrap; font-family: 'Hind Siliguri', sans-serif; max-height: 320px; overflow-y: auto; margin-bottom: 6px; }
.mk-loan-name { flex: 1; font-family: 'Tiro Bangla', serif; font-size: 16px; color: #F2ECD9; cursor: pointer; }
.mk-loan-arrows { display: flex; flex-direction: column; gap: 2px; }
.mk-loan-arrows button { background: #163732; border: none; color: #9FC2BA; border-radius: 6px; padding: 2px; cursor: pointer; }
.mk-loan-arrows button:disabled { opacity: 0.3; }
.mk-loan-amounts { margin-top: 8px; cursor: pointer; }
.mk-loan-remaining { font-family: 'Tiro Bangla', serif; font-size: 20px; color: #F5EFDD; font-variant-numeric: tabular-nums; }
.mk-loan-of { font-size: 12px; color: #7FA39B; margin-left: 4px; }
.mk-loan-meta { display: flex; gap: 12px; font-size: 11.5px; color: #8FB3AC; margin-top: 8px; }
.mk-loan-actions { display: flex; gap: 14px; margin-top: 10px; }
.mk-loan-actions button { background: none; border: none; color: #9FC2BA; font-size: 12px; display: flex; align-items: center; gap: 4px; cursor: pointer; font-family: 'Hind Siliguri', sans-serif; }
.mk-danger-text { color: #E17A6B !important; }

.mk-fab { position: absolute; bottom: 84px; right: 20px; width: 50px; height: 50px; border-radius: 50%; background: linear-gradient(180deg, #DDB967, #C9A24B); color: #10251F; border: none; display: flex; align-items: center; justify-content: center; box-shadow: 0 10px 20px -6px rgba(201,162,75,0.5); cursor: pointer; }

.mk-modal-backdrop { position: absolute; inset: 0; background: rgba(4,12,11,0.7); display: flex; align-items: flex-end; z-index: 20; }
.mk-modal { background: #0F2926; border-top: 1px solid #245049; border-radius: 20px 20px 0 0; padding: 20px; width: 100%; max-height: 85%; overflow-y: auto; }
.mk-modal-head { display: flex; justify-content: space-between; align-items: center; font-family: 'Tiro Bangla', serif; font-size: 17px; color: #F2ECD9; margin-bottom: 14px; }
.mk-modal-head button { background: none; border: none; color: #9FC2BA; cursor: pointer; }
.mk-label { font-size: 12px; color: #8FB3AC; display: block; margin: 10px 0 5px; }
.mk-input { width: 100%; background: #0A211E; border: 1px solid #245049; color: #F2ECD9; border-radius: 10px; padding: 10px 12px; font-size: 14px; font-family: 'Hind Siliguri', sans-serif; box-sizing: border-box; }
.mk-input::placeholder { color: #4E6E68; }

.mk-back { background: none; border: none; color: #C9A24B; font-size: 13px; display: flex; align-items: center; gap: 2px; cursor: pointer; padding: 0; margin-bottom: 4px; font-family: 'Hind Siliguri', sans-serif; }

.mk-monthpicker { display: flex; align-items: center; justify-content: center; gap: 16px; margin-bottom: 16px; }
.mk-monthpicker button { background: #163732; border: none; color: #C9A24B; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer; }
.mk-month-label { font-family: 'Tiro Bangla', serif; font-size: 16px; color: #F2ECD9; min-width: 130px; text-align: center; }

.mk-payment-row { padding: 10px 0; border-bottom: 1px solid #1B3B37; }
.mk-payment-row:last-child { border-bottom: none; }
.mk-payment-top { display: flex; justify-content: space-between; align-items: center; cursor: pointer; }
.mk-payment-name { font-size: 14px; color: #EDE7D2; font-weight: 500; }
.mk-payment-due { font-size: 11px; color: #7FA39B; margin-top: 2px; }
.mk-status { font-size: 11px; padding: 3px 9px; border-radius: 999px; font-weight: 600; }
.mk-status-good { background: rgba(79,209,165,0.15); color: #6FE0B5; }
.mk-status-warn { background: rgba(240,180,90,0.15); color: #F0B45A; }
.mk-status-due { background: rgba(225,122,107,0.15); color: #E17A6B; }
.mk-payment-edit { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
.mk-checkline { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: #CFE3DE; }

.mk-swipe-row { display: flex; align-items: center; gap: 8px; }
.mk-swipe-row .mk-ledger-row { flex: 1; }
.mk-x { background: none; border: none; color: #5E7D77; cursor: pointer; padding: 4px; }

.mk-jar-wrap { display: flex; align-items: center; gap: 18px; margin-bottom: 14px; }
.mk-jar-svg { width: 90px; height: 110px; flex-shrink: 0; }
.mk-jar-amount { font-family: 'Tiro Bangla', serif; font-size: 22px; color: #F5EFDD; }

.mk-plan-row { display: flex; flex-direction: column; gap: 2px; padding: 9px 0; border-bottom: 1px dashed #1E3D3A; }
.mk-plan-row:last-child { border-bottom: none; }
.mk-plan-month { font-size: 13px; color: #EDE7D2; font-weight: 600; }
.mk-plan-detail { font-size: 11.5px; color: #8FB3AC; }
.mk-plan-balance { font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; }
.mk-plan-balance.good { color: #6FE0B5; }
.mk-plan-balance.bad { color: #E17A6B; }

.mk-lock-screen { padding: 60px 24px; text-align: center; display: flex; flex-direction: column; align-items: center; }
.mk-lock-title { font-family: 'Tiro Bangla', serif; font-size: 18px; color: #E7DFC7; margin: 14px 0 4px; }
.mk-lock-input { text-align: center; letter-spacing: 6px; font-size: 20px; max-width: 200px; margin: 14px 0 10px; }
.mk-pin-error { color: #E17A6B; font-size: 12px; margin: 4px 0 10px; }
.mk-shake { animation: mkshake 0.4s; border-color: #E17A6B !important; }
@keyframes mkshake { 10%,90%{transform:translateX(-2px);} 20%,80%{transform:translateX(3px);} 30%,50%,70%{transform:translateX(-5px);} 40%,60%{transform:translateX(5px);} }

.mk-settings-row { display: flex; justify-content: space-between; align-items: center; }
.mk-settings-label { font-size: 13.5px; color: #EDE7D2; font-weight: 600; }
.mk-theme-toggle { background: #163732; border: 1px solid #26504A; color: #E8C978; font-size: 12px; padding: 8px 14px; border-radius: 999px; display: flex; align-items: center; gap: 6px; cursor: pointer; font-family: 'Hind Siliguri', sans-serif; }
.mk-pin-flow { margin-top: 10px; padding-top: 10px; border-top: 1px dashed #1E3D3A; }

.mk-dti-row { display: flex; align-items: center; gap: 16px; }
.mk-dti-ring-wrap { position: relative; width: 74px; height: 74px; flex-shrink: 0; }
.mk-dti-ring { width: 74px; height: 74px; transform: rotate(-90deg); }
.mk-dti-track { fill: none; stroke: #163732; stroke-width: 3; }
.mk-dti-fill { fill: none; stroke-width: 3; stroke-linecap: round; }
.mk-dti-good { stroke: #4FD1A5; }
.mk-dti-warn { stroke: #F0B45A; }
.mk-dti-bad { stroke: #E17A6B; }
.mk-dti-neutral { stroke: #4E6E68; }
.mk-dti-value { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-family: 'Tiro Bangla', serif; font-size: 15px; color: #F2ECD9; }
.mk-dti-text { flex: 1; }
.mk-dti-status { font-size: 13px; font-weight: 600; margin-bottom: 3px; }
.mk-dti-status.mk-dti-good { color: #6FE0B5; }
.mk-dti-status.mk-dti-warn { color: #F0B45A; }
.mk-dti-status.mk-dti-bad { color: #E17A6B; }
.mk-dti-status.mk-dti-neutral { color: #9FC2BA; }

/* ===== LIGHT THEME ===== */
.mk-root.mk-light { background: #EDE6D3; }
.mk-root.mk-light .mk-phone { background: #FAF6EA; border-color: #DDD3B8; box-shadow: 0 30px 60px -25px rgba(120,100,60,0.35); }
.mk-root.mk-light .mk-topbar { border-color: #E1D8BC; }
.mk-root.mk-light .mk-brand { color: #2A2118; }
.mk-root.mk-light .mk-tagline { color: #6B5F47; }
.mk-root.mk-light .mk-report-btn { background: #EFE7CF; border-color: #D8CDA9; color: #9A7A2E; }
.mk-root.mk-light .mk-bottomnav { background: #F5EFE0; border-color: #E1D8BC; }
.mk-root.mk-light .mk-navbtn { color: #9C9070; }
.mk-root.mk-light .mk-navbtn-active { color: #9A7A2E; }
.mk-root.mk-light .mk-hero { background: linear-gradient(160deg, #F3ECD8, #ECE3CB); border-color: #DED2AF; }
.mk-root.mk-light .mk-hero-warn { background: linear-gradient(160deg, #FBE9E6, #F7DDD8) !important; border-color: #D99A90 !important; }
.mk-root.mk-light .mk-low-balance-warn { color: #B4523F; }
.mk-root.mk-light .mk-hero-label { color: #6B5F47; }
.mk-root.mk-light .mk-hero-number { color: #241C10; }
.mk-root.mk-light .mk-hero-meta { color: #6B5F47; }
.mk-root.mk-light .mk-dot { background: #C9BC94; }
.mk-root.mk-light .mk-progress-track { background: #E6DBBE; }
.mk-root.mk-light .mk-card { background: #F5F0E1; border-color: #E1D8BC; }
.mk-root.mk-light .mk-card-title { color: #241C10; }
.mk-root.mk-light .mk-stat { border-color: #E1D8BC; }
.mk-root.mk-light .mk-stat-mint { background: rgba(47,143,108,0.10); }
.mk-root.mk-light .mk-stat-gold { background: rgba(154,122,46,0.10); }
.mk-root.mk-light .mk-stat-label { color: #6B5F47; }
.mk-root.mk-light .mk-stat-value { color: #241C10; }
.mk-root.mk-light .mk-ledger-row { border-color: #E4DAC0; }
.mk-root.mk-light .mk-ledger-label { color: #3A3122; }
.mk-root.mk-light .mk-ledger-leader { border-color: #C9BC94; }
.mk-root.mk-light .mk-ledger-value { color: #241C10; }
.mk-root.mk-light .mk-ledger-sub { color: #7A6E54; }
.mk-root.mk-light .mk-plan-of { color: #7A6E54; }
.mk-root.mk-light .mk-total { border-top-color: #9A7A2E; }
.mk-root.mk-light .mk-total-label { color: #3A3122; }
.mk-root.mk-light .mk-total-value { color: #241C10; }
.mk-root.mk-light .mk-empty-icon { background: #EFE7CF; }
.mk-root.mk-light .mk-empty-title { color: #241C10; }
.mk-root.mk-light .mk-empty-desc { color: #6B5F47; }
.mk-root.mk-light .mk-subtle { color: #6B5F47; }
.mk-root.mk-light .mk-chip { background: #EFE7CF; border-color: #D8CDA9; color: #3A3122; }
.mk-root.mk-light .mk-chip-flame { border-color: #C99A4A; color: #8A5A1E; }
.mk-root.mk-light .mk-loan-card { background: #F5F0E1; border-color: #E1D8BC; }
.mk-root.mk-light .mk-priority-badge { background: #EFE7CF; color: #9A7A2E; }
.mk-root.mk-light .mk-priority-input { background: #EFE7CF; color: #9A7A2E; border-color: #D8CDA9; }
.mk-root.mk-light .mk-loan-name { color: #241C10; }
.mk-root.mk-light .mk-loan-arrows button { background: #EFE7CF; color: #6B5F47; }
.mk-root.mk-light .mk-loan-remaining { color: #241C10; }
.mk-root.mk-light .mk-loan-of { color: #6B5F47; }
.mk-root.mk-light .mk-loan-meta { color: #6B5F47; }
.mk-root.mk-light .mk-loan-actions button { color: #6B5F47; }
.mk-root.mk-light .mk-modal-backdrop { background: rgba(60,50,30,0.35); }
.mk-root.mk-light .mk-modal { background: #FBF7EC; border-color: #DDD3B8; }
.mk-root.mk-light .mk-modal-head { color: #241C10; }
.mk-root.mk-light .mk-modal-head button { color: #6B5F47; }
.mk-root.mk-light .mk-label { color: #6B5F47; }
.mk-root.mk-light .mk-input { background: #FFFFFF; border-color: #D8CDA9; color: #241C10; }
.mk-root.mk-light .mk-input::placeholder { color: #B8AC8A; }
.mk-root.mk-light .mk-back { color: #9A7A2E; }
.mk-root.mk-light .mk-monthpicker button { background: #EFE7CF; color: #9A7A2E; }
.mk-root.mk-light .mk-month-label { color: #241C10; }
.mk-root.mk-light .mk-payment-row { border-color: #E4DAC0; }
.mk-root.mk-light .mk-payment-name { color: #241C10; }
.mk-root.mk-light .mk-payment-due { color: #6B5F47; }
.mk-root.mk-light .mk-checkline { color: #3A3122; }
.mk-root.mk-light .mk-x { color: #A89972; }
.mk-root.mk-light .mk-jar-amount { color: #241C10; }
.mk-root.mk-light .mk-plan-row { border-color: #E4DAC0; }
.mk-root.mk-light .mk-plan-month { color: #241C10; }
.mk-root.mk-light .mk-plan-detail { color: #6B5F47; }
.mk-root.mk-light .mk-report-text { background: #FFFFFF; border-color: #D8CDA9; color: #3A3122; }
.mk-root.mk-light .mk-segmented { background: #FFFFFF; border-color: #D8CDA9; }
.mk-root.mk-light .mk-segmented button { color: #6B5F47; }
.mk-root.mk-light .mk-settings-label { color: #241C10; }
.mk-root.mk-light .mk-theme-toggle { background: #EFE7CF; border-color: #D8CDA9; color: #8A5A1E; }
.mk-root.mk-light .mk-pin-flow { border-color: #E1D8BC; }
.mk-root.mk-light .mk-lock-title { color: #241C10; }
.mk-root.mk-light .mk-dti-track { stroke: #EFE7CF; }
.mk-root.mk-light .mk-dti-value { color: #241C10; }

@media (max-width: 460px) {
  .mk-root { padding: 0; }
  .mk-phone { max-width: 100%; min-height: 100vh; border-radius: 0; border: none; }
}
`;
