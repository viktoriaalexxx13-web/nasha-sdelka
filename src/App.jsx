import { useState } from 'react'
import { supabase } from './lib/supabase'
import './styles.css'

export default function App() {
  const [screen, setScreen] = useState('welcome')
  const [displayName, setDisplayName] = useState('')
  const [pin, setPin] = useState('')
  const [roomCode, setRoomCode] = useState('')
  const [invitePin, setInvitePin] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [room, setRoom] = useState(null)

  async function createRoom() {
    if (!displayName.trim() || !/^\d{4,8}$/.test(pin)) {
      setMessage('Введи имя и личный PIN из 4–8 цифр.')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      const { error: authError } =
        await supabase.auth.signInAnonymously()

      if (authError) throw authError

      const { data, error } = await supabase.rpc('create_game_room', {
        p_display_name: displayName.trim(),
        p_pin: pin
      })

      if (error) throw error

      const created = Array.isArray(data) ? data[0] : data

      if (!created?.room_id || !created?.room_code) {
        throw new Error('Не удалось получить данные комнаты.')
      }

      setRoom({
        id: created.room_id,
        code: created.room_code,
        name: displayName.trim()
      })

      setScreen('created')
    } catch (error) {
      setMessage(error.message || 'Не удалось создать комнату.')
    } finally {
      setLoading(false)
    }
  }

  async function makeInvite() {
    if (!room?.id) return

    setLoading(true)
    setMessage('')

    try {
      const { data, error } = await supabase.rpc('create_room_invite', {
        p_room_id: room.id
      })

      if (error) throw error

      setInvitePin(String(data))
      setScreen('invite')
    } catch (error) {
      setMessage(error.message || 'Не удалось создать приглашение.')
    } finally {
      setLoading(false)
    }
  }

  async function joinRoom() {
    const cleanRoomCode = roomCode.trim().toUpperCase()
    const cleanInvitePin = invitePin.trim()

    if (
      !displayName.trim() ||
      !/^[A-F0-9]{8}$/.test(cleanRoomCode) ||
      !/^\d{8}$/.test(cleanInvitePin) ||
      !/^\d{4,8}$/.test(pin)
    ) {
      setMessage(
        'Проверь код комнаты, PIN приглашения, своё имя и личный PIN.'
      )
      return
    }

    setLoading(true)
    setMessage('')

    try {
      const { error: authError } =
        await supabase.auth.signInAnonymously()

      if (authError) throw authError

      const { data, error } = await supabase.rpc('join_game_room', {
        p_room_code: cleanRoomCode,
        p_invite_pin: cleanInvitePin,
        p_display_name: displayName.trim(),
        p_pin: pin
      })

      if (error) throw error

      if (!data) {
        throw new Error(
          'Не удалось войти. Проверь код комнаты и PIN приглашения.'
        )
      }

      setRoom({
        id: data,
        code: cleanRoomCode,
        name: displayName.trim()
      })

      setScreen('joined')
    } catch (error) {
      setMessage(error.message || 'Не удалось войти в комнату.')
    } finally {
      setLoading(false)
    }
  }

  async function copyInvite() {
    const text = `Код комнаты: ${room?.code}\nPIN приглашения: ${invitePin}`

    try {
      await navigator.clipboard.writeText(text)
      setMessage('Коды скопированы.')
    } catch {
      setMessage('Не удалось скопировать. Перепиши коды вручную.')
    }
  }

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <section className="panel">
        <div className="brand-mark">✦</div>
        <p className="eyebrow">ИГРА ДЛЯ ДВОИХ</p>
        <h1>Наша <span>сделка</span></h1>
        <p className="subtitle">
          80 заданий. Два игрока. Одна общая история.
        </p>

        {screen === 'welcome' && (
          <div className="actions">
            <button
              className="primary-button"
              onClick={() => setScreen('create')}
            >
              Создать нашу комнату
            </button>

            <button
              className="secondary-button"
              onClick={() => setScreen('join')}
            >
              У меня есть приглашение
            </button>
          </div>
        )}

        {screen === 'create' && (
          <div className="form-area">
            <h2>Начнём игру</h2>
            <p>Ты создаёшь комнату и приглашаешь второго игрока.</p>

            <label>Твоё имя</label>
            <input
              value={displayName}
              onChange={e => setDisplayName(e.target.value)}
              placeholder="Например, Вика"
            />

            <label>Твой личный PIN</label>
            <input
              type="password"
              inputMode="numeric"
              maxLength="8"
              value={pin}
              onChange={e => setPin(e.target.value)}
              placeholder="4–8 цифр"
            />

            <button
              className="primary-button"
              disabled={loading}
              onClick={createRoom}
            >
              {loading ? 'Создаём…' : 'Создать комнату'}
            </button>

            <button
              className="text-button"
              onClick={() => {
                setMessage('')
                setScreen('welcome')
              }}
            >
              Назад
            </button>
          </div>
        )}

        {screen === 'created' && (
          <div className="form-area">
            <h2>Комната создана</h2>
            <p>Твой код комнаты:</p>

            <div className="code-display">{room?.code}</div>

            <p>Теперь создай одноразовое приглашение для второго игрока.</p>

            <button
              className="primary-button"
              disabled={loading}
              onClick={makeInvite}
            >
              {loading ? 'Готовим приглашение…' : 'Создать приглашение'}
            </button>
          </div>
        )}

        {screen === 'invite' && (
          <div className="form-area">
            <h2>Приглашение готово</h2>
            <p>Передай Саше оба кода:</p>

            <label>Код комнаты</label>
            <div className="code-display">{room?.code}</div>

            <label>PIN приглашения</label>
            <div className="code-display">{invitePin}</div>

            <p className="hint">
              Приглашение действует 24 часа и используется один раз.
            </p>

            <button
              className="secondary-button"
              onClick={copyInvite}
            >
              Скопировать оба кода
            </button>
          </div>
        )}

        {screen === 'join' && (
          <div className="form-area">
            <h2>Войти в игру</h2>

            <label>Твоё имя</label>
            <input
              value={displayName}
              onChange={e => setDisplayName(e.target.value)}
              placeholder="Например, Саша"
            />

            <label>Код комнаты</label>
            <input
              value={roomCode}
              onChange={e => setRoomCode(e.target.value.toUpperCase())}
              maxLength="8"
              placeholder="8 символов"
            />

            <label>PIN приглашения</label>
            <input
              inputMode="numeric"
              maxLength="8"
              value={invitePin}
              onChange={e => setInvitePin(e.target.value)}
              placeholder="8 цифр из приглашения"
            />

            <label>Твой личный PIN</label>
            <input
              type="password"
              inputMode="numeric"
              maxLength="8"
              value={pin}
              onChange={e => setPin(e.target.value)}
              placeholder="Придумай 4–8 цифр"
            />

            <button
              className="primary-button"
              disabled={loading}
              onClick={joinRoom}
            >
              {loading ? 'Входим…' : 'Войти в комнату'}
            </button>

            <button
              className="text-button"
              onClick={() => {
                setMessage('')
                setScreen('welcome')
              }}
            >
              Назад
            </button>
          </div>
        )}

        {screen === 'joined' && (
          <div className="form-area">
            <h2>Ты в комнате!</h2>
            <p>
              Комната <strong>{room?.code}</strong> успешно подключена.
            </p>
            <p>Следующий шаг — загрузить игровой экран.</p>
          </div>
        )}

        {message && <p className="message">{message}</p>}

        <div className="panel-footer">
          ВАША ИСТОРИЯ НАЧИНАЕТСЯ ЗДЕСЬ
        </div>
      </section>
    </main>
  )
}
