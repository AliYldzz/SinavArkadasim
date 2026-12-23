# Sınav Yol Arkadaşım

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-059669?style=for-the-badge&logo=vercel&logoColor=white)](https://up-school-app-preneur-project.vercel.app)
[![React](https://img.shields.io/badge/React-18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![React Native](https://img.shields.io/badge/React_Native-Expo-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%26_Auth-3ECF8E?style=for-the-badge&logo=supabase&logoColor=black)](https://supabase.com/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Gemini](https://img.shields.io/badge/Gemini_API-Vision_%26_JSON-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)

**Sınav Yol Arkadaşım**, Up School programı kapsamında geliştirilen; YKS (TYT/AYT) öğrencilerinin alanına (Sayısal, Sözel, Eşit Ağırlık, Dil) ve çalışma hedeflerine göre kişiselleştirilmiş program oluşturan, **Hata Kumbarası** modülüyle fotoğrafı yüklenen soruları **Gemini Vision** tabanlı görüntü anlama ve çözümleme ile açıklayan web ve mobil çalışma planlayıcısıdır.

- **Canlı Web Uygulaması:** [up-school-app-preneur-project.vercel.app](https://up-school-app-preneur-project.vercel.app)

---

## Sistem Mimarisi

```mermaid
flowchart LR
    W["Web Frontend\n(React + Vite PWA · Vercel)"] -->|Auth & CRUD / RLS| SB[("Supabase\nPostgreSQL + Auth")]
    M["Mobile App\n(React Native + Expo)"] -->|Auth & CRUD / RLS| SB
    W -->|"POST /api/gemini"| PX["Vercel Serverless Proxy\n(api/gemini.js)"]
    PX -->|"GEMINI_API_KEY (Server-Side)"| GM["Google Gemini API\n(gemini-1.5-flash)"]
    DEV["Lokal Geliştirme\n(FastAPI + SQLite + DARR)"] -->|"GEMINI_API_KEY (.env)"| GM
```

### Mimari Bileşenler
- **Frontend (Web):** React 18 + Vite (PWA destekli), Vercel üzerinde statik olarak yayınlanır (`web/`).
- **Serverless AI Proxy:** Web istemcisinin Gemini çağrıları `api/gemini.js` üzerinden sunucu tarafında yönlendirilir (`vercel.json`); `GEMINI_API_KEY` tarayıcı paketine (`VITE_`) dahil edilmez.
- **Veritabanı ve Kimlik Doğrulama:** Supabase (PostgreSQL, Supabase Auth ve Row Level Security — [`supabase_setup.sql`](./supabase_setup.sql)).
- **Mobil Uygulama:** React Native + Expo (TypeScript) (`mobile/`).
- **Lokal Geliştirme Backend'i:** Python, FastAPI, SQLAlchemy ORM, SQLite ve kural tabanlı DARR motoru (`backend/`).

---

## Güvenlik Mimarisi

- **Sunucu Tarafı Gemini API Anahtarı:** Web uygulamasında (`web/src/aiService.js`) `VITE_GEMINI_API_KEY` kullanılmaz. Tüm Gemini istekleri `/api/gemini` ucuna (`api/gemini.js`) gönderilir; API anahtarı yalnızca Vercel ortam değişkeni (`GEMINI_API_KEY`) olarak sunucuda tutulur.
- **Supabase İstemci Anahtarı:** `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` istemci tarafında yer alır; veri erişimi Supabase **Row Level Security (RLS)** politikalarıyla sınırlandırılır.
- **Mobil Notu:** Geliştirme ortamında `mobile/lib/aiService.ts` doğrudan ortam değişkeni okur; mobil uygulamanın üretim derlemelerinde de aynı sunucu proxy'sine (`/api/gemini`) yönlendirilmesi önerilir.
- **Ortam Şablonları:** Gerçek anahtarlar `.gitignore` (`.env*`) ile korunur; örnek şablonlar [`web/.env.example`](./web/.env.example) ve [`backend/.env.example`](./backend/.env.example) dosyalarında yer alır.

---

## DARR Algoritması ve AI Planlama Mantığı

Projede **iki farklı planlama katmanı** bulunur ve her birinin rolü aşağıda açıkça ayrılmıştır:

### 1. Kural Tabanlı DARR Motoru (`backend/app/darr_engine/engine.py`)
**DARR (Dynamic Adaptive Road Re-routing)**, öğrencinin kaçırdığı veya aksattığı görevleri kalan süre ve bilişsel yüke göre yeniden dağıtan kural tabanlı optimizasyon motorudur:
- **Girdiler:** Sınava kalan gün sayısı, haftalık/günlük çalışma süresi limiti, öğrencinin anlık enerji seviyesi (`1–5`), konu ağırlık/zorluk tablosu (`CURRICULUM_DATA`) ve ön koşul bağımlılık ağacı (`PREREQUISITES` — ör. *Fonksiyonlar → Türev → İntegral*, *Newton → Basit Harmonik Hareket*).
- **Öncelik Puanı:**
  - Enerji verimlilik katsayısı: `energy_factor = 0.6 + (energy_level * 0.1)` (`1 → 0.7`, `5 → 1.1`)
  - Görev önceliği: `priority_score = (weight * 100) / max(1, remaining_days * daily_goal_hours * energy_factor)`
- **Bilişsel Yük Dengeleme:** Ön koşul sıralamasını koruyarak ve aynı güne birden fazla `"Zor"` konu gelmesini önleyerek görevleri 7 günlük takvime yerleştirir. Backend'de (`backend/app/api/endpoints/plan.py`) Gemini yanıtı alınamadığında veya hibrit akışta doğrudan devreye girer.

### 2. Gemini Tabanlı Başlangıç Planı ve Soru Çözümleme (`gemini-1.5-flash`)
- **Başlangıç Çalışma Planı (`generateInitialStudyPlan`):** Öğrencinin alanına (Sayısal, Sözel, Eşit Ağırlık, Dil) göre filtrelenen yerleşik MEB görev havuzundan (`MEB_TASK_LIBRARY`) pedagojik kurallarla (ilk 3 gün kolay görevlerle güven inşası, zayıf derslere kademeli geçiş, ön koşul sırası) 5 günlük yapılandırılmış JSON planı üretilir.
- **Hata Kumbarası (`solveAndAnalyzeQuestion`):** Yüklenen soru fotoğrafı **Gemini Vision tabanlı görüntü anlama ve soru çözümleme** ile analiz edilerek metin, ders, konu, zorluk seviyesi ve adım adım çözüm JSON olarak döndürülür.
- **Model Yapılandırması:** Varsayılan model **`gemini-1.5-flash`**'tır; sunucu proxy'sinde `GEMINI_MODEL` ortam değişkeni ile izin verilen güncel modellere (`gemini-2.0-flash`, `gemini-2.5-flash`) kod değişikliği olmadan geçilebilir.
- **Şeffaflık Notu:** Canlı web/mobil istemcisindeki `rescheduleStudyPlan` işlevi şu an geçici rastgele gün dağıtımı kullanmaktadır; istemci tarafının da `backend/app/darr_engine/engine.py` içindeki tam DARR motoruna bağlanması sonraki geliştirme adımıdır.

---

## Web ve Mobil Özellik Karşılaştırması

| Özellik | Web (`web/`) | Mobil (`mobile/`) |
| :--- | :---: | :---: |
| Supabase Auth (Giriş / Kayıt / Alan Seçimi) | Evet | Evet |
| Günlük & Haftalık Çalışma Programı | Evet | Evet |
| Hata Kumbarası (Gemini Vision Soru Çözümleme) | Evet | Evet |
| Çalışma Zamanlayıcısı (Timer / Focus) | Evet | Evet |
| Dersler, Profil & İstatistikler | Evet | Evet |
| Admin İstatistik Paneli | Evet (`Admin.jsx`) | — |
| PWA Desteği (Offline Cache) | Evet (`vite-plugin-pwa`) | — |
| Çevrimdışı İstek Kuyruğu (`offlineQueue.ts`) | — | Evet |

---

## Ekran Görüntüleri

> Web ve mobil uygulamaya ait ekran görüntüleri `docs/screenshots/` altına eklendiğinde bu bölümde görüntülenecektir. Canlı web arayüzü [up-school-app-preneur-project.vercel.app](https://up-school-app-preneur-project.vercel.app) üzerinden incelenebilir.

---

## Kurulum ve Çalıştırma

### 1. Supabase Veritabanı Kurulumu
1. [Supabase Dashboard](https://supabase.com/dashboard) üzerinden projenizi açın.
2. **SQL Editor → New Query** ekranında [`supabase_setup.sql`](./supabase_setup.sql) dosyasının içeriğini çalıştırarak tabloları ve RLS politikalarını oluşturun.

### 2. Web Uygulaması (React + Vite)
Örnek ortam dosyasını kopyalayıp kendi Supabase bilgilerinizi girin:

```bash
cd web
cp .env.example .env.local
```

Bağımlılıkları kurun ve geliştirme sunucusunu başlatın:

```bash
npm install
```

```bash
npm run dev
```

*(Canlı Vercel dağıtımında sunucu ortam değişkeni olarak `GEMINI_API_KEY` tanımlanmalıdır; `VITE_GEMINI_API_KEY` kullanılmamalıdır.)*

### 3. Mobil Uygulama (React Native + Expo)
```bash
cd mobile
npm install
```

```bash
npx expo start -c
```

### 4. Lokal Backend (FastAPI + SQLite + DARR)
Örnek ortam dosyasını kopyalayıp `GEMINI_API_KEY` değerini tanımlayın:

```bash
cd backend
cp .env.example .env
```

Sanal ortam oluşturup bağımlılıkları yükleyin:

```bash
python -m venv venv
# Windows
.\venv\Scripts\activate
# macOS / Linux
source venv/bin/activate

pip install -r requirements.txt
```

FastAPI sunucusunu başlatın:

```bash
python -m uvicorn app.main:app --reload --host 0.0.0.0
```

---

## Test ve Doğrulama

- Repoda API ve Gemini bağlantılarını doğrulamak için manuel test betikleri bulunmaktadır (`test.py`, `backend/test_endpoint.py`, `backend/test_gemini_now.py`).
- Otomatik birim/entegrasyon test paketi (`pytest` / `vitest`) henüz eklenmemiştir; DARR motoru (`backend/app/darr_engine/engine.py`) ve `/api/gemini` proxy'si için otomatik test kapsamı sonraki aşamada planlanmaktadır.

---

*Up School programı kapsamında geliştirilmiştir · [Ali Yıldız](https://github.com/AliYldzz)*
