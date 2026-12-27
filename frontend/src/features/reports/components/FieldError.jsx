// A short error message shown under one field
function FieldError({ id, message }) {
  if (!message) return null
  return <p id={id} className="field__error">{message}</p>
}

export default FieldError