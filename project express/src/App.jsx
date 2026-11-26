import { useState } from 'react'
import './App.css'

function App() {
  const [count, setCount] = useState(0)

  return (
    <main className="demo">
      <h1>Count:{count}</h1>

      <button
        type="button"
        className="button button-primary"
        onClick={() => setCount((current) => current + 1)}
      >
        Increase
      </button>

      <div className="button-row">
        <button
          type="button"
          className="button button-delete"
          onClick={() => setCount(0)}
        >
          Delete
        </button>
        <button type="button" className="button button-outline">
          Outline
        </button>
        <button type="button" className="button button-secondary">
          secondary
        </button>
        <button type="button" className="button button-ghost">
          Ghost
        </button>
      </div>

      <p>This is test</p>
      <p>Students</p>
      <p>I am user and age is 20</p>
    </main>
  )
}

export default App
