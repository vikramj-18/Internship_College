export function validateLoginCredentials(email, password) {
  if (!email.trim() || !password) {
    return { email: null, error: 'Enter your email and password.' }
  }

  return { email: email.trim().toLowerCase(), error: null }
}