import { useState } from 'react'
import { submitVictimReport } from '../reportsApi.js'
import { SOURCE_LABELS } from '../reportLabels.js'
import FieldError from './FieldError.jsx'
import ScammerContactField, { checkScammerContact, cleanScammerContact } from './ScammerContactField.jsx'

// Today's date on the user's device, in the YYYY-MM-DD format a date input uses
const today = () => new Date().toLocaleDateString('en-CA')

// Used to move the cursor to the first field with a problem
const FIELD_IDS = {
  name: 'victim-name',
  phone: 'victim-phone',
  date: 'victim-date',
  contact: 'victim-scammer',
  message: 'victim-message',
  amount: 'victim-amount',
}

function VictimReportForm({ onCreated, onCancel }) {
  const [victimName, setVictimName] = useState('')
  const [victimPhone, setVictimPhone] = useState('')
  const [source, setSource] = useState('phone_call')
  const [incidentDate, setIncidentDate] = useState('')
  const [contactType, setContactType] = useState('phone')
  const [scammerContact, setScammerContact] = useState('')
  const [messageText, setMessageText] = useState('')
  const [amountLost, setAmountLost] = useState('')
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const isCall = source === 'phone_call'

  function clearError(key) {
    setErrors((current) => ({ ...current, [key]: '' }))
  }

  // Checked in the same order as the fields appear on screen
  function validate() {
    const found = {}
    if (victimName.trim().length < 2) found.name = "Enter the victim's name."
    if (!/^[0-9]{8}$/.test(victimPhone)) found.phone = 'Enter the 8-digit phone number.'
    if (incidentDate && incidentDate > today()) found.date = 'The date cannot be in the future.'
    const contactError = checkScammerContact(contactType, scammerContact)
    if (contactError) found.contact = contactError
    if (messageText.trim().length < 10) {
      found.message = isCall ? 'Describe what the caller said (at least 10 characters).' : 'Enter the full message the victim received.'
    }
    if (amountLost && !/^\d{1,7}(\.\d{1,3})?$/.test(amountLost)) {
      found.amount = 'Enter the amount in Bahraini dinars, for example 120.500'
    }
    return found
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setServerError('')

    const found = validate()
    setErrors(found)
    const firstProblem = Object.keys(found)[0]
    if (firstProblem) {
      document.getElementById(FIELD_IDS[firstProblem])?.focus() // also scrolls to it
      return
    }

    setIsSaving(true)
    try {
      const report = await submitVictimReport({
        victimName: victimName.trim(),
        victimPhone,
        source,
        messageText: messageText.trim(),
        amountLost,
        scammerContact: cleanScammerContact(contactType, scammerContact),
        incidentDate,
      })
      onCreated(report)
    } catch (err) {
      setServerError(err.message)
      setIsSaving(false)
    }
  }

  return (
    <form className="report-form" onSubmit={handleSubmit} noValidate>
      {serverError && <div className="alert alert--error" role="alert">{serverError}</div>}

      <div className="report-form__row">
        <div className="field">
          <label htmlFor="victim-name" className="field__label">Victim name</label>
          <input
            id="victim-name"
            className="input"
            value={victimName}
            onChange={(event) => { setVictimName(event.target.value); clearError('name') }}
            maxLength={150}
            aria-invalid={Boolean(errors.name)}
            aria-describedby="victim-name-error"
            disabled={isSaving}
          />
          <FieldError id="victim-name-error" message={errors.name} />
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
              onChange={(event) => { setVictimPhone(event.target.value.replace(/\D/g, '').slice(0, 8)); clearError('phone') }}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby="victim-phone-error"
              disabled={isSaving}
            />
          </div>
          <FieldError id="victim-phone-error" message={errors.phone} />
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
          <label htmlFor="victim-date" className="field__label">When did it happen? (optional)</label>
          <input
            id="victim-date"
            className="input"
            type="date"
            max={today()}
            value={incidentDate}
            onChange={(event) => { setIncidentDate(event.target.value); clearError('date') }}
            aria-invalid={Boolean(errors.date)}
            aria-describedby="victim-date-error"
            disabled={isSaving}
          />
          <FieldError id="victim-date-error" message={errors.date} />
        </div>
      </div>

      <ScammerContactField
        id="victim-scammer"
        type={contactType}
        value={scammerContact}
        error={errors.contact}
        hint="Optional. Helps connect this report to other cases."
        disabled={isSaving}
        onTypeChange={(type) => { setContactType(type); clearError('contact') }}
        onValueChange={(value) => { setScammerContact(value); clearError('contact') }}
      />

      <div className="field">
        <label htmlFor="victim-message" className="field__label">
          {isCall ? 'What the caller said' : 'Message the victim received'}
        </label>
        <textarea
          id="victim-message"
          className="input report-form__message"
          rows={5}
          dir="auto"
          maxLength={5000}
          placeholder={isCall ? 'Who they claimed to be and what they asked for.' : ''}
          value={messageText}
          onChange={(event) => { setMessageText(event.target.value); clearError('message') }}
          aria-invalid={Boolean(errors.message)}
          aria-describedby="victim-message-error"
          disabled={isSaving}
        />
        <FieldError id="victim-message-error" message={errors.message} />
      </div>

      <div className="report-form__row">
        <div className="field">
          <label htmlFor="victim-amount" className="field__label">Amount lost (BD)</label>
          <input
            id="victim-amount"
            className="input"
            inputMode="decimal"
            placeholder="0.000"
            value={amountLost}
            onChange={(event) => { setAmountLost(event.target.value.replace(/[^\d.]/g, '')); clearError('amount') }}
            aria-invalid={Boolean(errors.amount)}
            aria-describedby="victim-amount-error"
            disabled={isSaving}
          />
          <FieldError id="victim-amount-error" message={errors.amount} />
        </div>
        <div aria-hidden="true" />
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