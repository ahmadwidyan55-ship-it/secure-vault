# Quick Fix: Gagal Kirim Email Reset Password

## Masalah
Error "Failed to send reset email. Please try again." muncul saat mencoba reset password.

## Penyebab
Supabase Auth email belum dikonfigurasi untuk mengirim email secara otomatis. Ini normal untuk project development yang baru dibuat.

## Solusi Tercepat (3 menit)

### Opsi 1: Reset Via Supabase Dashboard
Ini cara paling mudah dan langsung bisa digunakan:

1. **Buka Supabase Dashboard**
   - Go to: https://supabase.com/dashboard
   - Pilih project "SecureVault"

2. **Masuk ke Authentication**
   - Klik menu **"Authentication"** di sidebar kiri
   - Klik **"Users"**

3. **Cari User**
   - Cari email: `ahmadwidyan55@gmail.com`
   - Atau user lain yang ingin direset

4. **Reset Password**
   - Klik **tiga titik (⋮)** di sebelah kanan user
   - Ada 2 pilihan:
     - **"Send Password Recovery"** → User dapat email (jika SMTP sudah setup)
     - **Manual update password via SQL** (lihat di bawah)

### Opsi 2: Update Password Manual via SQL
Jika email tidak bisa terkirim, langsung update password:

1. Di Supabase Dashboard, klik **"SQL Editor"**

2. Jalankan query ini:
```sql
-- Ganti 'your_new_password' dengan password baru
-- Ganti 'ahmadwidyan55@gmail.com' dengan email user
UPDATE auth.users 
SET 
  encrypted_password = crypt('your_new_password', gen_salt('bf')),
  updated_at = now()
WHERE email = 'ahmadwidyan55@gmail.com';
```

3. Klik **"Run"**

4. Sekarang bisa login dengan password baru!

### Opsi 3: Setup Email (Untuk jangka panjang)

Jika ingin email reset password berfungsi, setup SMTP provider:

#### A. Gunakan Resend (Paling Mudah - Gratis 3000 email/bulan)

1. **Daftar Resend**
   - Go to: https://resend.com
   - Sign up gratis
   - Verifikasi email

2. **Dapatkan API Key**
   - Di dashboard Resend, klik **"API Keys"**
   - Klik **"Create API Key"**
   - Beri nama: "SecureVault"
   - Copy API key (format: `re_...`)

3. **Configure di Supabase**
   - Buka Supabase Dashboard → **Project Settings**
   - Klik **"Auth"** → **"SMTP Settings"**
   - Toggle **"Enable Custom SMTP"** = ON
   - Isi:
     ```
     Host: smtp.resend.com
     Port: 587
     Sender name: SecureVault
     Sender email: onboarding@resend.dev
     Username: resend
     Password: [paste API key dari Resend]
     ```
   - Klik **"Save"**

4. **Test**
   - Scroll ke bawah di SMTP Settings
   - Klik **"Send test email"**
   - Masukkan email kamu
   - Check inbox (atau spam)

5. **Coba Forgot Password Lagi**
   - Sekarang forgot password di aplikasi harusnya berfungsi!

#### B. Atau Gunakan Gmail SMTP (Alternatif)

1. **Enable 2-Step Verification di Gmail**
   - Go to: https://myaccount.google.com/security
   - Enable "2-Step Verification"

2. **Generate App Password**
   - Di halaman security yang sama
   - Scroll ke "App passwords"
   - Generate password untuk "Mail" - "Other"
   - Copy 16-digit password

3. **Configure di Supabase**
   - Host: `smtp.gmail.com`
   - Port: `587`
   - Username: `your-email@gmail.com`
   - Password: [16-digit app password]
   - Sender: `your-email@gmail.com`

## Verifikasi Setup

### Test Email Berhasil:
✅ Email masuk dalam 1-2 menit
✅ Link di email bisa diklik
✅ Redirect ke `/reset-password` dengan token
✅ Bisa set password baru
✅ Login dengan password baru berhasil

### Jika Masih Error:
1. Check browser console (F12) untuk error detail
2. Check Supabase Logs (Dashboard → Logs → Auth)
3. Verify SMTP credentials benar
4. Test dengan email provider lain

## Catatan Penting

⚠️ **Master Password vs Login Password**
- **Login password** = untuk masuk ke aplikasi (BISA direset)
- **Master password** = untuk enkripsi vault (TIDAK BISA direset)
- Forgot password hanya reset login password!

⚠️ **Security**
- Jangan share API key/SMTP credentials
- Gunakan App Password, bukan password utama Gmail
- Rate limit: max 10 email/jam untuk free tier

⚠️ **Production**
- Setup custom domain untuk sender email
- Gunakan professional SMTP provider
- Monitor email deliverability
- Setup SPF, DKIM, DMARC records

## Troubleshooting

### "SMTP not authenticated"
→ Username/password salah, coba generate ulang

### "Rate limit exceeded"
→ Tunggu 1 jam atau upgrade plan

### Email masuk spam
→ Setup SPF/DKIM records atau gunakan custom domain

### Link expired
→ Link valid 1 jam, request reset baru

## Need Help?

Jika masih stuck:
1. Check dokumentasi lengkap: `docs/EMAIL_SETUP.md`
2. Check Supabase docs: https://supabase.com/docs/guides/auth/auth-smtp
3. Atau bisa pakai reset manual via SQL dulu untuk testing
