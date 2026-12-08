import { validateLoginCredentials } from '../src/auth.js'

describe('login credentials', () => {
  test('requires an email and password', () => {
    expect(validateLoginCredentials('  ', 'secret')).toEqual({
      email: null,
      error: 'Enter your email and password.',
    })
    expect(validateLoginCredentials('person@example.com', '')).toEqual({
      email: null,
      error: 'Enter your email and password.',
    })
  })

  test('trims and lowercases the email', () => {
    expect(validateLoginCredentials('  PERSON@EXAMPLE.COM  ', 'secret')).toEqual({
      email: 'person@example.com',
      error: null,
    })
  })
})