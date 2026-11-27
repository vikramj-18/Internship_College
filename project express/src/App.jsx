import { useState } from 'react'
import './App.css'

const STORAGE_KEY = 'contact-form-submissions'
const subjectLabels = {
  general: 'General enquiry',
  collaboration: 'Collaboration',
  support: 'Support',
  other: 'Other',
}

function loadSubmissions() {
  try {
    const savedSubmissions = window.localStorage.getItem(STORAGE_KEY)
    const submissions = savedSubmissions ? JSON.parse(savedSubmissions) : []

    if (!Array.isArray(submissions)) {
      throw new Error('Saved submissions are not in the expected format.')
    }

    return { submissions, storageError: '' }
  } catch (error) {
    console.error('Could not load saved submissions.', error)
    return {
      submissions: [],
      storageError: 'Saved entries could not be loaded from this browser.',
    }
  }
}

function App() {
  const [savedData, setSavedData] = useState(loadSubmissions)
  const [statusMessage, setStatusMessage] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const newSubmission = {
      id: `${Date.now()}-${savedData.submissions.length}`,
      name: formData.get('name').trim(),
      email: formData.get('email').trim(),
      phone: formData.get('phone').trim(),
      subject: formData.get('subject'),
      message: formData.get('message').trim(),
    }
    const submissions = [...savedData.submissions, newSubmission]

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(submissions))
      setSavedData({ submissions, storageError: '' })
      setStatusMessage('Your submission was saved and added to the table.')
    } catch (error) {
      console.error('Could not save submission to this browser.', error)
      setSavedData({
        submissions,
        storageError: 'This entry is only available until you leave this page.',
      })
      setStatusMessage('Your submission was added to the table for this session.')
    }

    form.reset()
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
            {statusMessage}
          </p>
        </form>
      </section>

      <section className="submissions-card" aria-labelledby="submissions-title">
        <div className="submissions-heading">
          <div>
            <p className="eyebrow">YOUR SUBMISSIONS</p>
            <h2 id="submissions-title">Messages</h2>
          </div>
          <span className="submission-count">
            {savedData.submissions.length}{' '}
            {savedData.submissions.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {savedData.storageError && (
          <p className="storage-warning" role="status">
            {savedData.storageError}
          </p>
        )}

        {savedData.submissions.length === 0 ? (
          <p className="empty-state">Your submitted details will appear here.</p>
        ) : (
          <div className="table-scroll">
            <table className="submissions-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Phone</th>
                  <th scope="col">Subject</th>
                  <th scope="col">Message</th>
                </tr>
              </thead>
              <tbody>
                {savedData.submissions.map((submission) => (
                  <tr key={submission.id}>
                    <td>{submission.name}</td>
                    <td>{submission.email}</td>
                    <td>{submission.phone || '—'}</td>
                    <td>{subjectLabels[submission.subject] ?? submission.subject}</td>
                    <td className="message-cell">{submission.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}

export default App
