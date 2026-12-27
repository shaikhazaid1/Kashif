import FieldError from './FieldError.jsx'

export const CONTACT_TYPES = {
  phone: { label: 'Phone number', placeholder: '+973 3600 1122', inputMode: 'tel' },
  iban: { label: 'Bank account (IBAN)', placeholder: 'BH67 BMAG 0000 1299 1234 56', inputMode: 'text' },
  link: { label: 'Link', placeholder: 'example.com/login', inputMode: 'url' },
  email: { label: 'Email', placeholder: 'name@example.com', inputMode: 'email' },
}

// Returns an error message, or '' if the value is fine (the field is optional)
export function checkScammerContact(type, value) {
  const text = value.trim()
  if (!text) return ''
  if (type === 'phone' && !/^\+?[\d\s-]{8,16}$/.test(text)) {
    return 'Enter a phone number, for example +973 3600 1122.'
  }
  if (type === 'iban' && !/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(text.replace(/\s/g, '').toUpperCase())) {
    return 'Enter a valid IBAN. Bahraini IBANs start with BH and have 22 characters.'
  }
  if (type === 'link' && (/\s/.test(text) || !text.includes('.'))) {
    return 'Enter a link, for example example.com/login.'
  }
  if (type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
    return 'Enter an email address, for example name@example.com.'
  }
  return ''
}

// Puts the value in the form the evidence extraction expects
export function cleanScammerContact(type, value) {
  const text = value.trim()
  if (type === 'phone') return text.replace(/[\s-]/g, '')
  if (type === 'iban') return text.replace(/\s/g, '').toUpperCase()
  return text
}

function ScammerContactField({ id, type, value, error, hint, disabled, onTypeChange, onValueChange }) {
  const info = CONTACT_TYPES[type]
  const messageId = `${id}-message`

  return (
    <fieldset className="field contact-field" disabled={disabled}>
      <legend className="field__label">Scammer's contact details</legend>

      <div className="contact-field__types" role="group" aria-label="Type of contact">
        {Object.entries(CONTACT_TYPES).map(([key, option]) => (
          <button
            key={key}
            type="button"
            className={`contact-field__type ${type === key ? 'contact-field__type--active' : ''}`}
            aria-pressed={type === key}
            onClick={() => onTypeChange(key)}
          >
            {option.label}
          </button>
        ))}
      </div>

      <input
        id={id}
        className="input"
        dir="ltr"
        maxLength={300}
        inputMode={info.inputMode}
        placeholder={info.placeholder}
        aria-label={info.label}
        aria-invalid={Boolean(error)}
        aria-describedby={messageId}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
      />

      {error
        ? <FieldError id={messageId} message={error} />
        : <p id={messageId} className="field__hint">{hint}</p>}
    </fieldset>
  )
}

export default ScammerContactField