import { useState } from 'react'
import './App.css'

function App() {
  const [submitted, setSubmitted] = useState(false)

  function handleSubmit(event) {
    event.preventDefault()
    setSubmitted(true)
    event.currentTarget.reset()
  }

  return (
    <main className="page-shell">
      <section className="contact-card" aria-labelledby="form-title">
        <div className="form-intro">
          <p className="eyebrow">GET IN TOUCH</p>
          <h1 id="form-title">Let&apos;s start a conversation.</h1>
          <p className="intro-copy">
            Tell us a little about yourself and what you have in mind. We&apos;ll
            get back to you soon.
          </p>
        </div>

        <form className="contact-form" onSubmit={handleSubmit}>
          <div className="field-grid">
            <label className="form-field" htmlFor="full-name">
              <span>Name <span className="required-mark">*</span></span>
              <input
                autoComplete="name"
                id="full-name"
                name="name"
                placeholder="Your name"
                required
              />
            </label>

            <label className="form-field" htmlFor="email">
              <span>Email <span className="required-mark">*</span></span>
              <input
                autoComplete="email"
                id="email"
                name="email"
                placeholder="you@example.com"
                required
                type="email"
              />
            </label>

            <label className="form-field" htmlFor="phone">
              <span>Phone <span className="optional-label">(optional)</span></span>
              <input
                autoComplete="tel"
                id="phone"
                name="phone"
                placeholder="+1 (555) 000-0000"
                type="tel"
              />
            </label>

            <label className="form-field" htmlFor="subject">
              <span>Subject <span className="required-mark">*</span></span>
              <select defaultValue="" id="subject" name="subject" required>
                <option disabled value="">Choose a subject</option>
                <option value="general">General enquiry</option>
                <option value="collaboration">Collaboration</option>
                <option value="support">Support</option>
                <option value="other">Other</option>
              </select>
            </label>
          </div>

          <label className="form-field" htmlFor="message">
            <span>Message <span className="required-mark">*</span></span>
            <textarea
              id="message"
              name="message"
              placeholder="How can we help?"
              required
              rows="5"
            />
          </label>

          <div className="form-footer">
            <p className="form-note">
              <span className="required-mark">*</span> Required fields
            </p>
            <button className="submit-button" type="submit">
              Send message <span aria-hidden="true">→</span>
            </button>
          </div>
          <p aria-live="polite" className="success-message" role="status">
            {submitted
              ? 'Thanks for reaching out! Message delivery is not connected yet.'
              : ''}
          </p>
        </form>
      </section>
    </main>
  )
}

export default App
