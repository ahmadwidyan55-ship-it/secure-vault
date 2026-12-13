# Fitur Lupa Password (Forgot Password)

## Overview

Fitur ini memungkinkan pengguna untuk mereset **login password** mereka jika lupa. Penting untuk dicatat bahwa ini **hanya untuk login password**, bukan master password vault.

## Perbedaan Login Password vs Master Password

### Login Password
- Digunakan untuk autentikasi ke aplikasi (Supabase Auth)
- **BISA direset** menggunakan fitur forgot password
- Disimpan di Supabase dengan hashing
- Digunakan di halaman `/login`

### Master Password
- Digunakan untuk enkripsi/dekripsi data vault (AES-256-GCM)
- **TIDAK BISA direset** karena digunakan untuk enkripsi end-to-end
- Tidak pernah dikirim ke server
- Jika lupa, data vault tidak bisa dipulihkan (by design - zero-knowledge architecture)

## Alur Proses Reset Password

### 1. Request Reset Link
**Route:** `/forgot-password`

**Proses:**
1. User memasukkan email
2. Sistem mengirim email reset menggunakan Supabase Auth
3. Email berisi link dengan token recovery
4. User dialihkan ke halaman konfirmasi

**Catatan Penting:**
- Email akan dikirim walaupun email tidak terdaftar (security best practice - prevent email enumeration)
- Link reset valid selama 1 jam (default Supabase)

### 2. Reset Password
**Route:** `/reset-password`

**Proses:**
1. User klik link di email
2. Browser redirect ke `/reset-password` dengan token di URL hash
3. Sistem validasi token
4. User memasukkan password baru
5. Password divalidasi untuk strength
6. Password disimpan menggunakan Supabase Auth

**Validasi:**
- Minimal 8 karakter
- Password strength indicator (5 level)
- Konfirmasi password harus match

## File yang Dibuat/Dimodifikasi

### File Baru:
1. **`src/routes/forgot-password.tsx`**
   - Halaman untuk request reset link
   - Form input email
   - Warning tentang perbedaan login vs master password

2. **`src/routes/reset-password.tsx`**
   - Halaman untuk set password baru
   - Validasi token recovery
   - Password strength meter
   - Form password dengan show/hide toggle

### File yang Dimodifikasi:
1. **`src/routes/login.tsx`**
   - Menambahkan link "Forgot password?" di bawah field password

## UI Components

### Forgot Password Page
- Email input field
- Warning box (amber) tentang master password
- Submit button dengan loading state
- Back to login link

### Reset Password Page
- Password input dengan show/hide toggle
- Password strength meter (5 level dengan color coding)
- Confirm password input
- Match indicator
- Submit button dengan loading state

## Security Considerations

1. **Email Enumeration Prevention**
   - Sukses message ditampilkan bahkan jika email tidak terdaftar

2. **Token Expiration**
   - Reset token expire setelah 1 jam
   - Token hanya bisa digunakan sekali

3. **Password Strength**
   - Minimal strength level "Fair" (score 2/4)
   - Real-time strength indicator

4. **User Education**
   - Jelas membedakan login password vs master password
   - Warning di setiap halaman tentang master password

## Testing

### Manual Testing Checklist:
- [ ] Request reset link dengan email valid
- [ ] Request reset link dengan email tidak terdaftar
- [ ] Klik reset link dari email
- [ ] Set password baru dengan password lemah (harus ditolak)
- [ ] Set password baru dengan password kuat
- [ ] Login dengan password baru
- [ ] Test expired token (tunggu 1+ jam)
- [ ] Test token yang sudah digunakan

### Edge Cases:
- Token invalid/expired
- Password mismatch
- Weak password
- Network error saat submit

## User Flow Diagram

```
Login Page
    |
    v
"Forgot password?" link
    |
    v
Forgot Password Page (/forgot-password)
    |
    v
[User enters email]
    |
    v
Confirmation: "Check your email"
    |
    v
[Email sent with reset link]
    |
    v
User clicks link in email
    |
    v
Reset Password Page (/reset-password)
    |
    v
[User enters new password]
    |
    v
Password validated & saved
    |
    v
Redirect to Login
    |
    v
Login with new password
```

## Konfigurasi Email Template (Supabase)

Untuk customize email template, konfigurasi di Supabase Dashboard:
1. Go to Authentication > Email Templates
2. Edit "Reset Password" template
3. Customize subject, content, dan redirect URL

Default redirect URL: `${window.location.origin}/reset-password`

## Troubleshooting

### Email tidak diterima:
- Check spam folder
- Verifikasi SMTP configuration di Supabase
- Check Supabase logs

### Token invalid:
- Link sudah expire (>1 jam)
- Link sudah pernah digunakan
- Request reset link baru

### Password tidak bisa disimpan:
- Check Supabase connection
- Verify token masih valid
- Check browser console untuk error

## Future Improvements

Potential enhancements:
- [ ] Rate limiting untuk prevent spam
- [ ] Email verification sebelum bisa reset
- [ ] 2FA untuk reset password
- [ ] Security questions
- [ ] SMS-based reset sebagai alternatif
- [ ] Audit log untuk password reset attempts
