const KEY = 'qs_last_opened'

export function getLastOpened(): string | null {
  return localStorage.getItem(KEY)
}

export function setLastOpened(id: string) {
  localStorage.setItem(KEY, id)
}
