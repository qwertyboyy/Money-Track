# PRD — Personal Assistant Mobile App

**Versi:** 1.0  
**Status:** Draft / MVP  
**Platform:** Android & iOS  
**Frontend:** React Native + Expo + TypeScript  
**Backend:** Laravel API  
**Database:** MySQL  
**Authentication:** Laravel Sanctum  
**AI:** Google Gemini API — Free Tier  
**Push Notification:** Expo Notifications / FCM

---

## 1. Product Overview

### 1.1 Nama Produk

Nama sementara: **Personal Assistant**

Nama final dapat ditentukan kemudian.

### 1.2 Tujuan Produk

Personal Assistant adalah aplikasi mobile pribadi yang membantu pengguna mengelola:

- pemasukan;
- pengeluaran;
- hutang dan piutang;
- tugas/jobdesk;
- deadline;
- reminder;
- insight finansial;
- produktivitas.

Aplikasi juga menyediakan AI Assistant berbasis Google Gemini yang memungkinkan pengguna berinteraksi menggunakan bahasa natural.

Contoh:

> "Tadi makan siang 35 ribu."

Sistem memahami bahwa pengguna ingin mencatat pengeluaran.

Contoh lain:

> "Besok saya harus bikin laporan kegiatan."

AI membantu membuat task dengan deadline yang sesuai.

### 1.3 Prinsip Produk

> **Simple by default, powerful when needed.**

Pengguna tidak perlu memahami struktur database, terminology teknis, atau alur yang rumit untuk menggunakan aplikasi.

---

# 2. Problem Statement

Pengguna sering menggunakan beberapa aplikasi terpisah untuk:

- catatan keuangan;
- daftar tugas;
- reminder;
- catatan hutang;
- kalender;
- AI assistant.

Akibatnya data tersebar dan pengguna harus melakukan input berulang.

Personal Assistant menggabungkan fungsi-fungsi tersebut dalam satu aplikasi mobile dengan AI sebagai interface pintar.

Namun aplikasi tidak boleh menjadi terlalu kompleks.

Tujuan utama UX:

> Pengguna dapat mengetahui kondisi uang dan pekerjaan hanya dengan membuka satu aplikasi.

---

# 3. Target User

## 3.1 Primary User

Individual user yang ingin mengelola:

- keuangan pribadi;
- pekerjaan;
- tugas harian;
- hutang/piutang;
- deadline;
- reminder.

## 3.2 Future User

Potensi pengembangan:

- freelancer;
- content creator;
- mahasiswa;
- pekerja kantoran;
- small business owner.

MVP tetap difokuskan pada **single personal user**.

---

# 4. Product Goals

## Goal 1 — Financial Tracking

Pengguna dapat mengetahui:

- saldo;
- total pemasukan;
- total pengeluaran;
- hutang;
- piutang;
- histori transaksi.

## Goal 2 — Task Management

Pengguna dapat:

- membuat task;
- menentukan deadline;
- menentukan prioritas;
- mengubah progress;
- menyelesaikan task;
- melihat task yang terlambat.

## Goal 3 — AI Assistant

Pengguna dapat menggunakan bahasa natural untuk:

- mencatat transaksi;
- membuat task;
- mencari data;
- menganalisis finansial;
- menganalisis produktivitas;
- mendapatkan rekomendasi sederhana.

## Goal 4 — Simple UX

Pengguna dapat menyelesaikan tindakan utama dengan sedikit langkah dan tanpa harus memahami struktur aplikasi yang kompleks.

---

# 5. Non-Goals MVP

Fitur berikut tidak masuk MVP:

- multi-user collaboration;
- payroll;
- accounting profesional;
- investasi;
- cryptocurrency;
- integrasi bank otomatis;
- WhatsApp Bot;
- voice assistant kompleks;
- AI autonomous agent;
- budgeting kompleks;
- recurring invoice;
- marketplace;
- social features.

Fitur tersebut dapat dipertimbangkan setelah MVP stabil.

---

# 6. Information Architecture

Bottom navigation menggunakan maksimal 4 menu utama:

```text
┌───────────────────────────────┐
│                               │
│          SCREEN               │
│                               │
├───────────────────────────────┤
│ 🏠      💰       ✅      🤖  │
│ Home   Keuangan  Tugas    AI │
└───────────────────────────────┘
```

Menu utama:

1. Home
2. Keuangan
3. Tugas
4. AI

Profile dan Settings dapat diakses dari Home.

---

# 7. Screen List

## 7.1 Splash Screen

Fungsi:

- menampilkan logo;
- menampilkan nama aplikasi;
- mengecek authentication;
- redirect ke Home atau Login.

---

## 7.2 Login

Input:

- email;
- password.

Action:

- Masuk.

Future:

- biometric login;
- Google login.

---

# 8. Home

Home merupakan command center aplikasi.

## 8.1 Informasi Utama

Contoh:

```text
Selamat pagi, Hanif 👋

Saldo
Rp 1.850.000

┌──────────────┬──────────────┐
│ Pemasukan    │ Pengeluaran  │
│ Rp 3,1 jt    │ Rp 1,23 jt   │
└──────────────┴──────────────┘

Hutang
Rp 750.000
```

## 8.2 Task Hari Ini

```text
TUGAS HARI INI

🔴 Laporan kegiatan
Deadline hari ini

🟡 Desain poster
Deadline besok

🟢 Update website
```

## 8.3 Quick Actions

```text
[ + Pengeluaran ]

[ + Pemasukan ]

[ + Tugas ]
```

## 8.4 AI Input

Home menyediakan input singkat:

```text
🤖 Apa yang ingin kamu lakukan?

[ "Makan siang 35 ribu" ]
```

Input tersebut membuka AI Assistant dan memproses perintah natural language.

---

# 9. Financial Module

Menu Keuangan menampilkan:

```text
KEUANGAN

Saldo
Rp 1.850.000

Pemasukan
Rp 3.100.000

Pengeluaran
Rp 1.230.000

Hutang
Rp 750.000

Piutang
Rp 200.000
```

Tab:

```text
[ Ringkasan ] [ Transaksi ] [ Hutang ]
```

---

# 10. Transaction

Transaction memiliki dua tipe utama:

- income;
- expense.

## 10.1 Expense

Field:

- nominal;
- kategori;
- catatan;
- tanggal.

Contoh:

```text
Pengeluaran

Nominal
Rp 35.000

Kategori
Makanan

Catatan
Makan siang

Tanggal
2 September 2026

[ Simpan ]
```

## 10.2 Income

Field:

- nominal;
- sumber;
- catatan;
- tanggal.

Contoh:

```text
Pemasukan

Nominal
Rp 750.000

Sumber
Freelance

Catatan
Desain poster

Tanggal
2 September 2026

[ Simpan ]
```

---

# 11. Financial Categories

## 11.1 Expense

Default:

- Makanan;
- Transportasi;
- Tagihan;
- Belanja;
- Hiburan;
- Kesehatan;
- Pendidikan;
- Lainnya.

## 11.2 Income

Default:

- Gaji;
- Freelance;
- Bisnis;
- Bonus;
- Lainnya.

Kategori custom dapat ditambahkan pada versi berikutnya.

---

# 12. Debt & Receivable

Gunakan istilah UI:

> **Hutang & Piutang**

## 12.1 Hutang

Contoh:

```text
Andi

Rp 300.000

Jatuh tempo:
10 September

Status:
Belum Lunas
```

## 12.2 Piutang

Contoh:

```text
Budi

Rp 200.000

Jatuh tempo:
15 September

Status:
Belum Dibayar
```

Status:

- pending;
- paid;
- overdue.

Overdue dapat dihitung otomatis berdasarkan due date dan status.

---

# 13. Task Management

Menu Tugas:

```text
TUGAS

[ Semua ] [ Hari Ini ] [ Terlambat ]

🔴 Laporan kegiatan
80% · Hari ini

🟡 Desain poster
50% · Besok

🟢 Update website
100% · Selesai
```

Task harus mudah dipahami tanpa istilah project management yang kompleks.

---

# 14. Task Detail

Contoh:

```text
Laporan Kegiatan

Deskripsi:
Membuat laporan kegiatan...

Deadline:
02 September 2026

Prioritas:
High

Progress:
████████░░ 80%

Status:
Dikerjakan

Catatan:
Menunggu dokumentasi.
```

Actions:

```text
[ Update Progress ]

[ Tandai Selesai ]
```

---

# 15. Task Status

Status MVP:

- TODO;
- IN_PROGRESS;
- COMPLETED;
- CANCELLED.

## 15.1 Overdue

Overdue tidak menjadi status manual.

Sistem otomatis mendeteksi:

```text
deadline < current_datetime
AND status != COMPLETED
AND status != CANCELLED
```

Kemudian task ditampilkan sebagai:

> **Terlambat**

---

# 16. AI Assistant

AI Assistant adalah interface natural language untuk sistem.

Contoh:

```text
AI Assistant

AI:
Halo! Ada yang bisa saya bantu?

User:
Tadi saya makan siang 35 ribu.

AI:
Saya menemukan transaksi:

💸 Pengeluaran
Rp35.000
Kategori: Makanan
Tanggal: Hari ini

Simpan?

[ Ya ] [ Batal ]
```

AI tidak boleh menjadi sumber kebenaran data. Data tetap dikelola oleh Laravel dan MySQL.

---

# 17. AI Use Cases

## 17.1 Financial

User:

> "Berapa pengeluaran saya bulan ini?"

Backend mengambil data yang relevan kemudian Gemini menyusun jawaban.

User:

> "Pengeluaran saya paling banyak dimana?"

Laravel melakukan agregasi kategori kemudian Gemini menjelaskan hasilnya.

User:

> "Kalau saya mau hemat 500 ribu bulan depan, harus mengurangi apa?"

Laravel menyediakan ringkasan historis dan Gemini memberikan analisis.

---

## 17.2 Task

User:

> "Apa tugas saya hari ini?"

Laravel mengambil task hari ini dan Gemini merangkum.

User:

> "Mana yang harus saya kerjakan dulu?"

Gemini mempertimbangkan:

- deadline;
- priority;
- progress;
- status.

---

## 17.3 Create Task

User:

> "Besok bikin laporan kegiatan."

Gemini menghasilkan structured action:

```json
{
    "action": "create_task",
    "title": "Membuat laporan kegiatan",
    "deadline": "2026-09-03"
}
```

Laravel melakukan validation.

Sebelum data disimpan, aplikasi meminta konfirmasi user.

---

# 18. AI Architecture

Arsitektur wajib:

```text
React Native
     ↓
Laravel API
     ↓
Gemini API
     ↓
Laravel Tool / Function
     ↓
MySQL
```

Gemini tidak mendapatkan akses langsung ke database.

Laravel bertanggung jawab terhadap:

- authentication;
- authorization;
- validation;
- business logic;
- database;
- calculation;
- tool execution.

Gemini bertanggung jawab terhadap:

- memahami bahasa natural;
- memilih tool/function;
- menyusun respons;
- analisis dan rekomendasi.

---

# 19. Gemini Functions / Tools

Backend menyediakan fungsi yang dapat digunakan AI:

```text
get_financial_summary
get_transactions
get_expenses_by_category

create_transaction
update_transaction

get_debts
create_debt
mark_debt_paid

get_tasks
get_today_tasks
get_overdue_tasks

create_task
update_task
complete_task

get_productivity_summary
```

Tool harus memiliki authorization berdasarkan authenticated user.

AI tidak boleh mengakses data user lain.

---

# 20. AI Confirmation Policy

Semua action yang mengubah database harus melalui konfirmasi user.

Flow:

```text
User
 ↓
Gemini
 ↓
Structured Action
 ↓
Laravel Validation
 ↓
Confirmation
 ↓
Database
```

Contoh:

User:

> "Catat pengeluaran makan 50 ribu."

AI:

> Saya akan mencatat pengeluaran Rp50.000 — Makanan.
>
> Simpan?

Buttons:

```text
[ Ya ] [ Batal ]
```

Setelah user memilih Ya:

```text
POST /api/transactions
```

---

# 21. Token Optimization

Karena MVP menggunakan Gemini Free Tier, efisiensi token menjadi requirement.

## 21.1 Jangan Mengirim Database Mentah

Buruk:

```text
Gemini ← 500 transaksi
```

Lebih baik:

```text
MySQL
 ↓
Laravel aggregation
 ↓
{
  "food": 850000,
  "transport": 300000,
  "bills": 450000
}
 ↓
Gemini
```

## 21.2 Jangan Gunakan Gemini untuk CRUD Sederhana

Tidak perlu memanggil Gemini untuk:

- mengambil saldo;
- mengambil transaksi;
- menghitung total;
- menentukan overdue;
- mengambil task;
- authentication.

Semua dilakukan Laravel.

Gemini hanya digunakan jika membutuhkan:

- natural language understanding;
- reasoning;
- summarization;
- recommendation;
- natural language command.

---

# 22. Notification

MVP menyediakan notification:

## Task

> Deadline task besok.

## Overdue

> Task Anda melewati deadline.

## Debt

> Hutang kepada Andi jatuh tempo besok.

## Receivable

> Piutang Budi jatuh tempo besok.

Teknologi:

- Expo Notifications;
- FCM jika diperlukan.

---

# 23. Backend Architecture

Backend menggunakan Laravel API.

Recommended components:

```text
Laravel
├── Sanctum
├── API Resources
├── Form Requests
├── Policies
├── Services
├── Jobs
├── Notifications
└── Gemini Service
```

Struktur direktori:

```text
app/
├── Http/
│   ├── Controllers/
│   ├── Requests/
│   └── Resources/
│
├── Models/
│
├── Services/
│   ├── GeminiService.php
│   ├── FinancialService.php
│   └── TaskService.php
│
├── Jobs/
│
├── Notifications/
│
└── Policies/
```

---

# 24. Database Schema

## 24.1 users

```text
id
name
email
password
created_at
updated_at
```

## 24.2 transactions

```text
id
user_id
type
amount
category
description
transaction_date
created_at
updated_at
```

`type`:

```text
income
expense
```

## 24.3 debts

```text
id
user_id
person_name
type
amount
description
due_date
status
created_at
updated_at
```

`type`:

```text
debt
receivable
```

## 24.4 tasks

```text
id
user_id
title
description
priority
status
progress
deadline
completed_at
created_at
updated_at
```

## 24.5 task_logs

```text
id
task_id
user_id
action
old_value
new_value
created_at
```

## 24.6 categories

```text
id
user_id
type
name
created_at
updated_at
```

## 24.7 reminders

```text
id
user_id
type
reference_id
remind_at
is_sent
created_at
```

## 24.8 ai_conversations

```text
id
user_id
title
created_at
updated_at
```

## 24.9 ai_messages

```text
id
conversation_id
role
content
created_at
```

`role`:

```text
user
assistant
system
```

---

# 25. API Design

## Authentication

```text
POST /api/login
POST /api/register
POST /api/logout
GET  /api/user
```

## Dashboard

```text
GET /api/dashboard
```

## Transactions

```text
GET    /api/transactions
POST   /api/transactions
GET    /api/transactions/{id}
PUT    /api/transactions/{id}
DELETE /api/transactions/{id}
```

## Financial Summary

```text
GET /api/financial/summary
GET /api/financial/categories
```

## Debts

```text
GET  /api/debts
POST /api/debts
PUT  /api/debts/{id}
POST /api/debts/{id}/pay
```

## Tasks

```text
GET    /api/tasks
POST   /api/tasks
GET    /api/tasks/{id}
PUT    /api/tasks/{id}
DELETE /api/tasks/{id}

POST /api/tasks/{id}/complete
POST /api/tasks/{id}/progress
```

## AI

```text
POST /api/ai/chat
```

Laravel menangani komunikasi dengan Gemini.

---

# 26. React Native Architecture

Frontend menggunakan React Native + Expo + TypeScript.

Recommended:

```text
React Native
Expo
TypeScript
Expo Router
TanStack Query
Zustand
Axios
```

Struktur:

```text
src/
├── app/
│
├── screens/
│   ├── Home/
│   ├── Finance/
│   ├── Tasks/
│   └── AI/
│
├── components/
│   ├── cards/
│   ├── buttons/
│   ├── inputs/
│   └── modals/
│
├── services/
│   ├── api.ts
│   └── auth.ts
│
├── stores/
│
├── hooks/
│
├── types/
│
└── utils/
```

---

# 27. UI/UX Principles

## Rule 1 — Maksimal 4 Menu Utama

Home, Keuangan, Tugas, AI.

## Rule 2 — Gunakan Bahasa Manusia

Hindari:

> CREATE_TRANSACTION

Gunakan:

> Catat Pengeluaran

## Rule 3 — Form Pendek

Jangan meminta user mengisi informasi yang dapat disimpulkan sistem.

## Rule 4 — AI sebagai Shortcut

AI tidak menggantikan UI.

Pengguna tetap dapat melakukan semua fungsi utama secara manual.

## Rule 5 — Confirmation

AI harus meminta konfirmasi sebelum membuat atau mengubah data penting.

## Rule 6 — Consistent Status

Gunakan visual yang konsisten:

```text
Hijau  = selesai / positif
Merah  = terlambat / perhatian
Kuning = perlu perhatian
Abu    = belum aktif
```

---

# 28. Home Information Priority

Urutan informasi Home:

```text
1. Kondisi uang
2. Tugas hari ini
3. Deadline
4. Quick Actions
5. AI
```

AI tidak boleh mengambil alih Home.

Data pribadi tetap menjadi inti aplikasi.

---

# 29. Security Requirements

Wajib:

- Laravel Sanctum;
- HTTPS;
- password hashing;
- API authentication;
- authorization menggunakan Policy;
- validation setiap request;
- rate limiting AI endpoint;
- Gemini API key hanya di backend;
- API key tidak boleh disimpan di React Native;
- data user tidak boleh bocor ke user lain;
- tool/function Gemini harus menggunakan authenticated user context.

Untuk data finansial:

- database backup;
- audit log untuk perubahan penting;
- soft delete jika diperlukan.

---

# 30. Privacy & AI

Karena aplikasi menangani data finansial dan personal, Gemini harus menerima **data seminimal mungkin**.

Contoh:

Jangan mengirim seluruh transaksi user jika hanya membutuhkan total pengeluaran kategori.

Laravel harus melakukan filtering dan aggregation terlebih dahulu.

Gemini hanya menerima context yang diperlukan.

MVP menggunakan Gemini Free Tier untuk development dan penggunaan awal. Sebelum production skala besar, privacy, quota, biaya, dan kebijakan penggunaan data Gemini harus dievaluasi kembali.

---

# 31. MVP Development Phases

## Phase 1 — Foundation

- Laravel setup;
- MySQL;
- Sanctum;
- React Native + Expo;
- TypeScript;
- authentication;
- API structure.

## Phase 2 — Financial

- transaction;
- income;
- expense;
- categories;
- financial summary;
- transaction history.

## Phase 3 — Debt

- debt;
- receivable;
- due date;
- payment status;
- overdue detection.

## Phase 4 — Task

- CRUD task;
- priority;
- deadline;
- progress;
- completion;
- task log;
- overdue detection.

## Phase 5 — Dashboard

Integrasikan:

- financial summary;
- task summary;
- overdue;
- upcoming deadline.

## Phase 6 — AI

Implement:

- AI chat;
- create transaction;
- create task;
- query task;
- financial analysis;
- productivity analysis;
- function/tool calling.

## Phase 7 — Notification

- task reminder;
- overdue reminder;
- debt reminder;
- receivable reminder.

## Phase 8 — Polish

- UI refinement;
- loading states;
- error handling;
- offline handling;
- performance;
- security;
- testing.

---

# 32. MVP Success Criteria

## Financial

Pengguna dapat mencatat transaksi dalam kurang dari 10 detik.

## Task

Pengguna dapat membuat task dalam kurang dari 15 detik.

## AI

Pengguna dapat menggunakan bahasa natural untuk mencatat transaksi dan membuat task.

## Dashboard

Pengguna dapat mengetahui kondisi keuangan dan pekerjaan dari Home tanpa membuka banyak menu.

## UX

Pengguna baru dapat memahami fungsi utama aplikasi tanpa tutorial panjang.

---

# 33. End-to-End Example

User membuka aplikasi.

```text
HOME

Saldo       Rp1.850.000
Pengeluaran Rp1.230.000

Tugas hari ini:
🔴 Laporan
🟡 Poster
```

User membuka AI:

> "Saya baru bayar listrik 275 ribu."

AI:

> Saya akan mencatat:
>
> 💸 Pengeluaran  
> Rp275.000  
> Kategori: Tagihan  
> Catatan: Listrik
>
> Simpan?

User memilih:

```text
[ Simpan ]
```

Laravel:

```text
POST /api/transactions
```

Database menyimpan:

```text
type: expense
amount: 275000
category: Tagihan
description: Listrik
```

Home kemudian memperbarui saldo melalui API.

Gemini tidak digunakan untuk menghitung saldo.

---

# 34. Future Roadmap

## V2

- recurring expense;
- monthly budget;
- financial charts;
- calendar;
- advanced reminder;
- task attachment;
- task categories;
- custom categories.

## V3

- voice input;
- AI weekly report;
- AI financial coach;
- AI task planner;
- smart reminders.

## V4

- WhatsApp integration;
- Google Calendar;
- Gmail;
- bank/e-wallet integration jika tersedia dan aman;
- multi-device sync;
- advanced automation.

---

# 35. Product Architecture Principle

```text
              PERSONAL ASSISTANT
                     │
        ┌────────────┼────────────┐
        │            │            │
     FINANCE        TASK          AI
        │            │            │
        └────────────┼────────────┘
                     │
                  LARAVEL
                     │
                   MYSQL
```

Prinsip:

**React Native = interface mobile**

**Laravel = business logic dan security**

**MySQL = source of truth**

**Gemini = AI assistant / language interface / analysis**

Gemini tidak boleh menjadi pusat sistem.

---

# 36. Recommended Development Order

Urutan implementasi:

```text
1. Laravel API
2. Database migrations
3. Authentication
4. Financial module
5. Debt & Receivable
6. Task module
7. Dashboard API
8. React Native UI
9. Gemini Service
10. Gemini Function Calling
11. Push Notification
12. Testing
13. Security hardening
14. Production deployment
```

Setiap fase harus dapat diuji secara independen sebelum masuk ke fase berikutnya.

---

# 37. Definition of Done — MVP

MVP dianggap selesai jika:

- user dapat register/login;
- user dapat mencatat income;
- user dapat mencatat expense;
- user dapat melihat saldo;
- user dapat melihat histori transaksi;
- user dapat membuat hutang/piutang;
- user dapat menandai hutang/piutang lunas;
- user dapat membuat task;
- user dapat mengubah progress;
- user dapat menyelesaikan task;
- sistem mendeteksi task overdue;
- dashboard menampilkan ringkasan;
- AI dapat memahami perintah natural language;
- AI dapat membuat transaksi melalui confirmation flow;
- AI dapat membuat task melalui confirmation flow;
- AI dapat membaca data user melalui Laravel tools;
- Gemini API key tidak terekspos di mobile app;
- notification dasar berjalan;
- API memiliki authentication dan authorization;
- seluruh data user terisolasi;
- aplikasi dapat digunakan pada perangkat mobile dengan UI yang responsif dan sederhana.

---

# 38. Core Product Philosophy

Aplikasi ini bukan:

> "WhatsApp versi sendiri."

Aplikasi ini bukan:

> "Chatbot yang bisa mencatat uang."

Aplikasi ini adalah:

> **Personal Assistant yang menyatukan keuangan dan pekerjaan, dengan AI sebagai cara paling natural untuk berinteraksi dengan data pribadi.**

Core system:

```text
             USER
               │
       ┌───────┴───────┐
       │               │
    MANUAL             AI
       │               │
       └───────┬───────┘
               ↓
            LARAVEL
               ↓
             MYSQL
```

AI mempercepat interaksi, tetapi sistem tetap deterministic, aman, dan dapat diaudit.
