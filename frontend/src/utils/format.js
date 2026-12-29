const timeZone = 'Asia/Dhaka'

export function formatDate(value) {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone,
  }).format(new Date(value))
}

export function formatTime(value) {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  }).format(new Date(value))
}

export function formatSerial(value) {
  return String(value).padStart(3, '0')
}

export function getErrorMessage(error) {
  return (
    error.response?.data?.message ||
    'Something went wrong. Please try again.'
  )
}
