import { useState } from 'react'
import { analyseLink } from './linksApi.js'
import RiskResult from './components/RiskResult.jsx'
import AnalysisDetails from './components/AnalysisDetails.jsx'
import './links.css'

function CheckLinkPage() {
  const [url, setUrl] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [isChecking, setIsChecking] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const trimmed = url.trim()
    if (!trimmed) {
      setError('Please paste a link to check.')
      return
    }

    setError('')
    setResult(null)
    setIsChecking(true)
    try {
      setResult(await analyseLink(trimmed))
    } catch (err) {
      setError(err.message)
    } finally {
      setIsChecking(false)
    }
  }

  return (
    <div className="links-page">
      <div className="links-page__header">
        <h1 className="links-page__title">Check a link</h1>
        <p className="links-page__subtitle">
          Paste a link to see how risky it is before you open it.
        </p>
      </div>

      <form className="link-form" onSubmit={handleSubmit} noValidate>
        <div className="field link-form__field">
          <label htmlFor="link-url" className="field__label">Link</label>
          <input
            id="link-url"
            className="input link-form__input"
            type="text"
            inputMode="url"
            placeholder="https://example.com"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            maxLength={2048}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={error ? 'true' : undefined}
            disabled={isChecking}
          />
        </div>
        <button type="submit" className="btn btn--primary link-form__button" disabled={isChecking}>
          {isChecking ? 'Checking…' : 'Check link'}
        </button>
      </form>

      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}

      {isChecking && (
        <p className="page-status" role="status">
          Checking the link. This can take up to 20 seconds…
        </p>
      )}

      {result && (
        <div className="link-result">
          <RiskResult result={result} />
          <AnalysisDetails result={result} />
        </div>
      )}
    </div>
  )
}

export default CheckLinkPage