// Обёртка над fetch: JSON в обе стороны и единая обработка ошибок
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

interface Options {
  method?: 'GET' | 'POST'
  body?: unknown
  token?: string // токен сотрудника
}

export async function api<T>(path: string, { method, body, token }: Options = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(`/api${path}`, {
    method: method ?? (body !== undefined ? 'POST' : 'GET'),
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (res.status === 204) return null as T // нет содержимого
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    // Сервер присылает { error, fields? } — показываем первую понятную причину
    const fields = data.fields ? Object.values(data.fields).flat().join('; ') : ''
    throw new ApiError(res.status, fields || data.error || `Ошибка ${res.status}`)
  }
  return data as T
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Сервер недоступен')
