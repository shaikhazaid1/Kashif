SELECT email, mfa_enabled, mfa_secret IS NOT NULL AS has_secret
FROM users
WHERE email = 'sara12@gmail.com';