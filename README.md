# মুক্তিখাতা — সম্পূর্ণ App (Firebase + Vercel)

এই প্রজেক্টে মুক্তিখাতা অ্যাপটাকে একটা সত্যিকারের ওয়েব অ্যাপে রূপান্তর করা হয়েছে —
ইমেইল/পাসওয়ার্ড দিয়ে লগইন (Firebase Auth) এবং ডেটা ক্লাউডে সংরক্ষণ (Firestore),
যাতে যেকোনো ডিভাইস থেকে লগইন করলে একই হিসাব দেখতে পান।

## প্রজেক্ট স্ট্রাকচার

```
mukti-khata-app/
├── index.html
├── package.json
├── vite.config.js
├── firestore.rules
├── .env.example
└── src/
    ├── main.jsx          ← অ্যাপ শুরু হয় এখান থেকে
    ├── AuthGate.jsx       ← লগইন/সাইনআপ স্ক্রিন
    ├── firebase.js        ← Firebase কনফিগারেশন
    ├── MuktiKhata.jsx     ← মূল অ্যাপ (আগের সব ফিচার — অপরিবর্তিত)
    └── lib/storage.js     ← Firestore-এর সাথে সংযোগ করার ছোট্ট অ্যাডাপ্টার
```

`MuktiKhata.jsx` ফাইলটা আগের মতোই আছে — কোনো ফিচার বাদ পড়েনি। শুধু ডেটা এখন
Claude-এর সাময়িক storage-এর বদলে আপনার নিজের Firebase Firestore-এ জমা হবে।

---

## ধাপ ১: Firebase প্রজেক্ট তৈরি করুন

1. https://console.firebase.google.com এ যান, **Add project** চাপুন, একটা নাম দিন (যেমন `mukti-khata`)।
2. প্রজেক্ট তৈরি হয়ে গেলে বাম পাশের মেনু থেকে **Build → Authentication** এ যান।
   - **Get started** চাপুন।
   - **Sign-in method** ট্যাবে গিয়ে **Email/Password** চালু (enable) করুন।
3. বাম মেনু থেকে **Build → Firestore Database** এ যান।
   - **Create database** চাপুন।
   - **Production mode** বেছে নিন (আমরা নিজেদের সিকিউরিটি রুল বসাব)।
   - কাছের একটা location বেছে নিন (যেমন `asia-south1`)।
4. **Project settings** (⚙️ আইকন) → **General** ট্যাবে নিচে স্ক্রল করুন → **Your apps** → **Web (</>)** আইকনে চাপুন।
   - একটা নিকনেম দিন (যেমন `mukti-khata-web`), **Register app** চাপুন।
   - এখানে যে `firebaseConfig` অবজেক্টটা দেখাবে (apiKey, authDomain, projectId ইত্যাদি), সেটা কপি করে রাখুন — পরের ধাপে লাগবে।

### Firestore সিকিউরিটি রুল বসানো

**Firestore Database → Rules** ট্যাবে গিয়ে এই প্রজেক্টের `firestore.rules` ফাইলের কন্টেন্ট কপি করে
পেস্ট করে **Publish** চাপুন। এতে নিশ্চিত হবে যে প্রত্যেকে শুধু নিজের ডেটাই দেখতে/বদলাতে পারবে।

---

## ধাপ ২: লোকাল কম্পিউটারে সেটআপ

```bash
cd mukti-khata-app
npm install
cp .env.example .env.local
```

`.env.local` ফাইলটা খুলে Firebase থেকে কপি করা মানগুলো বসান:

```
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=mukti-khata.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=mukti-khata
VITE_FIREBASE_STORAGE_BUCKET=mukti-khata.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abcdef
```

তারপর চালু করুন:

```bash
npm run dev
```

ব্রাউজারে `http://localhost:5173` খুলে একটা অ্যাকাউন্ট তৈরি করে টেস্ট করুন।

---

## ধাপ ৩: GitHub-এ পুশ করুন

```bash
git init
git add .
git commit -m "মুক্তিখাতা — প্রথম কমিট"
```

GitHub-এ একটা নতুন (প্রাইভেট বা পাবলিক) রিপোজিটরি তৈরি করে সেখানে পুশ করুন:

```bash
git remote add origin https://github.com/<আপনার-ইউজারনেম>/mukti-khata.git
git push -u origin main
```

---

## ধাপ ৪: Vercel-এ ডিপ্লয় করুন

1. https://vercel.com এ গিয়ে GitHub দিয়ে সাইন ইন করুন।
2. **Add New → Project** চাপুন, আপনার `mukti-khata` রিপোজিটরিটা ইম্পোর্ট করুন।
3. Vercel নিজে থেকেই এটাকে **Vite** প্রজেক্ট হিসেবে চিনে নেবে (Build command: `vite build`, Output: `dist`)।
4. ডিপ্লয় করার আগে **Environment Variables** সেকশনে গিয়ে `.env.local`-এর ৬টা ভ্যারিয়েবলই একে একে যোগ করুন
   (নাম ও মান হুবহু একই রাখবেন, যেমন `VITE_FIREBASE_API_KEY`)।
5. **Deploy** চাপুন। কিছুক্ষণের মধ্যে একটা লিংক পাবেন (যেমন `mukti-khata.vercel.app`) — এটাই আপনার লাইভ অ্যাপ।

### Firebase Auth-এ ডোমেইন যোগ করা

Vercel-এর লিংক পাওয়ার পর Firebase Console → **Authentication → Settings → Authorized domains**-এ গিয়ে
আপনার Vercel ডোমেইনটা (যেমন `mukti-khata.vercel.app`) যোগ করে দিন — নাহলে লগইন কাজ করবে না।

---

## ডেটা কোথায় থাকে?

প্রতিটা ইউজারের হিসাব থাকে `users/{তার uid}/data/mukti-khata-state` — এই একটা Firestore ডকুমেন্টে,
পুরো JSON হিসেবে (আগে যেভাবে একটা key-তে সব রাখা হতো, ঠিক সেভাবেই)। একজনের ডেটা আরেকজন দেখতে পারবে না,
কারণ Firestore rules-এ `request.auth.uid == userId` চেক করা আছে।

## ভবিষ্যতে যা যোগ করা যায়

- **Google সাইন-ইন** — ইমেইল/পাসওয়ার্ডের পাশাপাশি এক-ক্লিকে Google দিয়ে লগইনের অপশন
- **অফলাইন সাপোর্ট** — Firestore-এর `enableIndexedDbPersistence` চালু করলে ইন্টারনেট না থাকলেও অ্যাপ কাজ করবে, নেট এলে সিঙ্ক হয়ে যাবে
- **কাস্টম ডোমেইন** — Vercel প্রজেক্ট সেটিংস থেকে নিজের ডোমেইন (যেমন `muktikhata.com`) যোগ করা যায়
- **PWA বানানো** — হোম স্ক্রিনে অ্যাড করে অ্যাপের মতো ব্যবহারের জন্য `vite-plugin-pwa` যোগ করা যায়
