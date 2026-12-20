// "Abebe Kebede" → "AK", "abebe" → "A": the letters in the round avatar
export const initials = name =>
  (name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => word[0])
    .join('')
    .toUpperCase();
