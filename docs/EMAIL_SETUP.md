# Setup Email untuk Password Reset

## Masalah Umum

Jika mendapat error "Failed to send reset email", kemungkinan email belum dikonfigurasi di Supabase.

## Solusi 1: Gunakan Email Default Supabase (Development)

Untuk development/testing, Supabase menyediakan email testing default:

### Langkah-langkah:
1. Buka **Supabase Dashboard** → Project kamu
2. Go to **Authentication** → **Email Templates**
3. Pastikan "Enable Email Confirmation" diaktifkan (jika perlu)
4. Test dengan email yang sudah terdaftar

### Catatan:
- Email default Supabase memiliki rate limit
- Hanya untuk development, tidak untuk production
- Email mungkin masuk ke spam folder

## Solusi 2: Reset Manual via Dashboard (Temporary)

Jika email tidak terkirim, bisa reset manual:

### Via Supabase Dashboard:
1. Buka **Supabase Dashboard**
2. Go to **Authentication** → **Users**
3. Cari user berdasarkan email
4. Klik tiga titik (⋮) di sebelah kanan
5. Pilih **"Send Password Recovery"**
6. Atau bisa langsung update password dari dashboard

### Via SQL Editor:
```sql
-- Update password langsung (hash akan otomatis)
-- JANGAN GUNAKAN DI PRODUCTION
UPDATE auth.users 
SET password = crypt('new_password_here', gen_salt('bf'))
WHERE email = 'ahmadwidyan55@gmail.com';
```

## Solusi 3: Konfigurasi SMTP Custom (Production)

Untuk production, sebaiknya gunakan SMTP provider sendiri:

### Rekomendasi SMTP Provider:
1. **Resend** (recommended, gratis 3,000 email/bulan)
2. **SendGrid** (gratis 100 email/hari)
3. **AWS SES** (sangat murah, butuh verifikasi)
4. **Mailgun** (gratis 5,000 email/bulan, 3 bulan pertama)

### Setup di Supabase:

#### 1. Via Dashboard (Recommended):
1. Buka **Supabase Dashboard** → Project Settings
2. Go to **Authentication** → **SMTP Settings**
3. Toggle "Enable Custom SMTP"
4. Masukkan:
   - **SMTP Host**: (e.g., smtp.resend.com)
   - **SMTP Port**: 587 atau 465
   - **Username**: (SMTP username)
   - **Password**: (SMTP password/API key)
   - **Sender Email**: (verified email address)
   - **Sender Name**: SecureVault
5. Click **Save**
6. Test dengan "Send test email"

#### 2. Via Environment Variables (.env):
```env
# Supabase SMTP Configuration
SUPABASE_SMTP_HOST=smtp.resend.com
SUPABASE_SMTP_PORT=587
SUPABASE_SMTP_USER=resend
SUPABASE_SMTP_PASS=re_yourApiKeyHere
SUPABASE_SMTP_ADMIN_EMAIL=noreply@yourdomain.com
SUPABASE_SMTP_SENDER_NAME=SecureVault
```

## Setup Resend (Recommended)

### 1. Daftar Resend:
- Go to https://resend.com
- Sign up (gratis)
- Verify domain atau gunakan testing domain

### 2. Dapatkan API Key:
- Go to **API Keys** di dashboard
- Create new API key
- Copy API key (re_...)

### 3. Konfigurasi di Supabase:
```
SMTP Host: smtp.resend.com
SMTP Port: 587
Username: resend
Password: re_yourApiKeyHere (API key dari step 2)
Sender Email: onboarding@resend.dev (untuk testing)
Sender Name: SecureVault
```

### 4. Test:
- Send test email dari Supabase dashboard
- Atau coba forgot password di aplikasi

## Customize Email Template

### 1. Via Supabase Dashboard:
1. Go to **Authentication** → **Email Templates**
2. Pilih "Reset Password"
3. Customize:

```html
<h2>Reset Your SecureVault Password</h2>
<p>Hi there,</p>
<p>You requested to reset your login password for SecureVault.</p>
<p>Click the button below to set a new password:</p>
<p><a href="{{ .ConfirmationURL }}">Reset Password</a></p>
<p>This link expires in 1 hour.</p>
<p><strong>Important:</strong> This only resets your login password. Your master password (for vault encryption) cannot be reset.</p>
<p>If you didn't request this, you can safely ignore this email.</p>
<p>Thanks,<br>SecureVault Team</p>
```

### 2. Variables yang Tersedia:
- `{{ .ConfirmationURL }}` - Reset link
- `{{ .SiteURL }}` - Base URL aplikasi
- `{{ .Email }}` - User email
- `{{ .Token }}` - Reset token (manual)

## Troubleshooting

### Email tidak masuk:
1. ✅ Check spam/junk folder
2. ✅ Verify SMTP credentials benar
3. ✅ Check Supabase logs (Dashboard → Logs)
4. ✅ Verify sender email sudah verified (untuk custom domain)
5. ✅ Test dengan email provider lain (Gmail, Outlook, etc)

### "SMTP not configured" error:
- Email belum disetup di Supabase
- Gunakan reset manual untuk testing
- Setup SMTP mengikuti langkah di atas

### "Rate limit exceeded":
- Terlalu banyak request dalam waktu singkat
- Tunggu 5-10 menit
- Atau setup SMTP custom untuk limit lebih tinggi

### Email terkirim tapi link tidak bekerja:
1. Check `redirectTo` URL di kode
2. Verify URL di Supabase → Authentication → URL Configuration
3. Add `http://localhost:8081` ke Redirect URLs untuk dev

## Testing Checklist

- [ ] Send reset email berhasil
- [ ] Email masuk ke inbox (bukan spam)
- [ ] Link di email valid dan bisa diklik
- [ ] Link redirect ke `/reset-password` dengan token
- [ ] Token valid dan bisa digunakan untuk reset
- [ ] Password berhasil diupdate
- [ ] Login dengan password baru berhasil

## Production Checklist

- [ ] Custom SMTP configured
- [ ] Sender domain verified
- [ ] Email template customized
- [ ] Redirect URLs configured (production domain)
- [ ] Rate limiting configured
- [ ] Email analytics/monitoring setup
- [ ] Test dari berbagai email provider (Gmail, Outlook, Yahoo)
- [ ] Check deliverability score

## Referensi

- [Supabase Email Documentation](https://supabase.com/docs/guides/auth/auth-smtp)
- [Resend Documentation](https://resend.com/docs/introduction)
- [Email Template Best Practices](https://supabase.com/docs/guides/auth/auth-email-templates)
