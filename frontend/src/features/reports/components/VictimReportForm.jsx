import { useState } from 'react'
import { submitVictimReport } from '../reportsApi.js'
import { SOURCE_LABELS } from '../reportLabels.js'

function VictimReportForm({ onCreated, onCancel }) {
  const [victimName, setVictimName] = useState('')
  const [victimPhone, setVictimPhone] = useState('')
  const [source, setSource] = useState('phone_call')
  const [amountLost, setAmountLost] = useState('')
  const [messageText, setMessageText] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()

    if (victimName.trim().length < 2) {
      setError("Please enter the victim's name.")
      return
    }
    if (!/^[0-9]{8}$/.test(victimPhone)) {
      setError('Phone number must be 8 digits.')
      return
    }
    if (messageText.trim().length < 10) {
      setError('Please enter the full message the victim received.')
      return
    }
    if (amountLost && !/^\d{1,7}(\.\d{1,3})?$/.test(amountLost)) {
      setError('Enter the amount in Bahraini dinars, for example 120.500')
      return
    }

    setError('')
    setIsSaving(true)
    try {
      const report = await submitVictimReport({
        victimName: victimName.trim(),
        victimPhone,
        source,
        messageText: messageText.trim(),
        amountLost,
      })
      onCreated(report)
    } catch (err) {
      setError(err.message)
      setIsSaving(false)
    }
  }

  return (
    <form className="report-form" onSubmit={handleSubmit} noValidate>
      {error && <div className="alert alert--error" role="alert">{error}</div>}

      <div className="report-form__row">
        <div className="field">
          <label htmlFor="victim-name" className="field__label">Victim name</label>
          <input
            id="victim-name"
            className="input"
            value={victimName}
            onChange={(event) => setVictimName(event.target.value)}
            maxLength={150}
            disabled={isSaving}
          />
        </div>
        <div className="field">
          <label htmlFor="victim-phone" className="field__label">Victim phone</label>
          <div className="input-group">
            <span className="input-group__prefix">+973</span>
            <input
              id="victim-phone"
              className="input input-group__field"
              type="tel"
              inputMode="numeric"
              value={victimPhone}
              onChange={(event) => setVictimPhone(event.target.value.replace(/\D/g, '').slice(0, 8))}
              disabled={isSaving}
            />
          </div>
        </div>
      </div>

      <div className="report-form__row">
        <div className="field">
          <label htmlFor="victim-source" className="field__label">Received through</label>
          <select
            id="victim-source"
            className="input"
            value={source}
            onChange={(event) => setSource(event.target.value)}
            disabled={isSaving}
          >
            {Object.entries(SOURCE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="victim-amount" className="field__label">Amount lost (BD)</label>
          <input
            id="victim-amount"
            className="input"
            inputMode="decimal"
            placeholder="0.000"
            value={amountLost}
            onChange={(event) => setAmountLost(event.target.value.replace(/[^\d.]/g, ''))}
            disabled={isSaving}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="victim-message" className="field__label">Message the victim received</label>
        <textarea
          id="victim-message"
          className="input report-form__message"
          rows={5}
          dir="auto"
          maxLength={5000}
          value={messageText}
          onChange={(event) => setMessageText(event.target.value)}
          disabled={isSaving}
        />
      </div>

      <div className="report-form__actions report-form__actions--split">
        <button type="button" className="btn btn--secondary" onClick={onCancel} disabled={isSaving}>
          Cancel
        </button>
        <button type="submit" className="btn btn--primary" disabled={isSaving}>
          {isSaving ? 'Saving…' : 'Save report'}
        </button>
      </div>
    </form>
  )
}

export default VictimReportForm