# DESIGN.md

# UI/UX Design Guideline

## Modern Finance Application Redesign

## 1. Overview

Dokumen ini berisi pedoman redesign UI/UX aplikasi keuangan agar memiliki tampilan modern, profesional, dan mudah digunakan seperti aplikasi perbankan digital.

Redesign hanya berfokus pada peningkatan:

- Visual interface
- Layout
- Typography
- Component consistency
- User experience

Tidak ada perubahan terhadap:

- Struktur menu
- Nama menu
- Fitur aplikasi
- Alur bisnis
- Fungsi yang sudah berjalan

Tujuan utama:

> Mengubah aplikasi menjadi lebih modern dan terpercaya tanpa mengubah cara pengguna menggunakan aplikasi.

---

# 2. Design Philosophy

## Design Direction

**Minimal Modern Finance Dashboard**

Karakter desain:

- Clean
- Professional
- Calm
- Trustworthy
- Information-focused

Prinsip utama:

> Jangan menambahkan dekorasi yang tidak membantu pengguna mengambil keputusan.

Fokus desain:

1. Informasi penting mudah ditemukan.
2. Angka finansial menjadi pusat perhatian.
3. Navigasi sederhana.
4. Interaksi nyaman di perangkat mobile.
5. Konsistensi antar halaman.

---

# 3. Design Principles

## 3.1 Clarity Over Decoration

Prioritas:

- Informasi jelas
- Layout rapi
- Kontras baik
- Tidak terlalu banyak elemen visual

Hindari:

- Gradient berlebihan
- Animasi tidak penting
- Shadow berat
- Card terlalu dekoratif

---

## 3.2 Financial Information First

Informasi keuangan harus menjadi elemen utama:

Contoh:

- Saldo
- Total pemasukan
- Total pengeluaran
- Nilai transaksi

Gunakan:

- Ukuran font besar
- Font weight bold
- Tabular numbers

---

# 4. Color System

## Primary Color

Digunakan untuk:

- Button utama
- Highlight
- Status positif
- Angka penting

Rekomendasi:

Primary Green:
#0F5132

Alternative Navy:
#12304A

---

## Background

Main Background:
#FFFFFF

Secondary Background:
#F7F8FA

---

## Neutral Colors

Text Primary:
#111827

Text Secondary:
#6B7280

Border:
#E5E7EB

---

## Status Colors

Success:

#16A34A

Warning:

#F59E0B

Danger:

#DC2626

---

# 5. Typography System

Gunakan font:

- Inter
- SF Pro
- Roboto

## Heading

Size:
20-24px

Weight:
700

## Section Title

Size:
16-18px

Weight:
600

## Body Text

Size:
14-16px

Weight:
400

## Caption

Size:
12-13px

---

# 6. Spacing System

Gunakan sistem spacing konsisten.

4px
8px
12px
16px
24px
32px

Aturan:

- Padding antar komponen konsisten.
- Hindari layout terlalu padat.
- Gunakan whitespace untuk meningkatkan fokus.

---

# 7. Border Radius

Standar:

Card:
12px

Button:
10-12px

Input:
10px

Badge:
999px

---

# 8. Component Guidelines

# Card Component

Style:

- Background putih
- Border tipis
- Shadow minimal
- Radius 10-14px

Contoh penggunaan:

- Balance card
- Transaction summary
- AI recommendation

---

# Button Component

Requirement:

- Minimum height: 44px
- Touch friendly
- Radius 10-12px

Jenis:

## Primary Button

Digunakan untuk aksi utama.

## Secondary Button

Digunakan untuk aksi tambahan.

---

# Input Component

Karakter:

- Border sederhana
- Background putih
- Label jelas
- Focus state terlihat

Requirement:

- Tinggi minimal 44px
- Mudah digunakan dengan keyboard mobile

---

# List Row Component

Pattern:

Icon
|
Title
Subtitle
|
Value / Status

Digunakan untuk:

- Transaksi
- Riwayat
- Daftar aktivitas

---

# Empty State

Jika tidak ada data:

Harus memiliki:

- Icon sederhana
- Judul
- Penjelasan singkat
- Action button bila diperlukan

---

# 9. Navigation Design

## Important Rule

Struktur menu tetap menggunakan menu yang sudah ada.

Tidak diperbolehkan:

- Menghapus menu
- Menambah menu baru
- Mengubah urutan menu

Yang diperbaiki:

- Icon
- Typography
- Active state
- Spacing
- Warna

---

## Navigation Style

Karakter:

- Minimal
- Mudah disentuh
- Konsisten

Target:

Maksimal 5 menu utama apabila struktur existing memungkinkan.

---

# 10. Dashboard Design

## Goal

Dashboard harus memberikan gambaran kondisi finansial dalam beberapa detik.

Prioritas:

## 1. Main Balance

Tampilkan:

- Total saldo
- Nilai utama

Style:

- Font besar
- Bold
- Dominan

---

## 2. Financial Summary

Berisi:

- Income
- Expense
- Remaining balance

Gunakan card sederhana.

---

## 3. Recent Activity

Format:

Tanggal

Icon kategori

Nama transaksi

Nominal

Status

---

# 11. Transaction Page

Tujuan:

Membuat pengguna mudah memahami histori transaksi.

Design:

- Timeline style
- Group berdasarkan tanggal
- Filter mudah ditemukan
- Status menggunakan badge

Contoh:

10 September 2026

🍔 Makan
Rp50.000

Success

09 September 2026

💳 Transfer
Rp500.000

Success

---

# 12. AI Assistant Design

## Concept

AI Chat + Financial Insight

Chat harus:

- Bersih
- Ringkas
- Mudah dibaca

Hindari:

- Paragraf panjang
- Jawaban tanpa struktur

---

## AI Recommendation Card

Format:

Financial Insight

Pengeluaran makan meningkat 25%

Rekomendasi:

Kurangi pengeluaran makan
sebesar Rp500.000/bulan

[Detail]

---

# 13. Mobile Optimization

Wajib diperhatikan:

## Safe Area

- Notch
- Bottom navigation
- Status bar

## Touch Target

Minimum:

44px

## Keyboard

Pastikan:

- Input tidak tertutup keyboard
- Scroll tetap nyaman

---

# 14. Design System Foundation

Sebelum redesign halaman:

Implementasikan:

## Tokens

- Color token
- Typography token
- Spacing token
- Radius token

## Components

Minimal:

Button
Input
Card
ListRow
Badge
EmptyState
Modal
BottomSheet

---

# 15. Redesign Priority

Tahapan implementasi:

## Phase 1

Dashboard

Focus:

- Information hierarchy
- Balance visualization
- Quick access

---

## Phase 2

Transaction

Focus:

- Readability
- Filtering
- History visualization

---

## Phase 3

AI Assistant

Focus:

- Conversation UX
- Recommendation cards

---

# 16. Final Design Goal

Hasil akhir harus terasa seperti:

- Mobile banking modern
- Profesional
- Aman dipercaya
- Mudah digunakan

Tetap mempertahankan:

✅ Menu lama  
✅ Fitur lama  
✅ Business process lama

Yang berubah:

✅ Tampilan  
✅ Pengalaman pengguna  
✅ Konsistensi desain  
✅ Kemudahan penggunaan

---

# Summary

Redesign bukan membuat aplikasi baru.

Tujuan redesign:

\*\*"Membuat aplikasi yang sama terasa seperti produk finansial modern dengan pengalaman pengguna yang jauh le
