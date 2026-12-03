
import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import './styles.css'

const categories = [
  'СВИДАНИЯ',
  'РОМАНТИКА',
  'УЖИНЫ',
  'ПРИКЛЮЧЕНИЯ',
  'БЛИЗОСТЬ',
  'СОРЕВНОВАНИЯ',
  'СЮРПРИЗЫ',
  'СТРАСТЬ 18+'
]

const burgundy = '#35101F'
const gold = '#D8B477'

export default function App() {
  const [screen, setScreen] = useState('welcome')
  const [tab, setTab] = useState('game')
  const [displayName, setDisplayName] = useState('')
  const [pin, setPin] = useState('')
  const [roomCode, setRoomCode] = useState('')
  const [invitePin, setInvitePin] = useState('')
  const [room, setRoom] = useState(null)
  const [game, setGame] = useState(null)
  const [user, setUser] = useState(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [spinning, setSpinning] = useState(false)
  const [reflection, setReflection] = useState('')
  const [bonusDescription, setBonusDescription] = useState('')
  const [bonusPlayer, setBonusPlayer] = useState('')
  const [wish, setWish] = useState('')
  const [inviteCreated, setInviteCreated] = useState('')

  const buttonStyle = {
    width: '100%',
    padding: '15px',
    border: 'none',
    borderRadius: '12px',
    background: `linear-gradient(135deg, ${gold}, #B98A55)`,
    color: burgundy,
    fontWeight: 700,
    fontSize: '15px',
    cursor: 'pointer',
    marginTop: '12px'
  }

  const secondaryStyle = {
    ...buttonStyle,
    background: 'rgba(255,255,255,0.07)',
    border: '1px solid rgba(216,180,119,0.45)',
    color: '#F6E8D5'
  }

  const inputStyle = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '13px',
    margin: '7px 0 15px',
    borderRadius: '10px',
    border: '1px solid rgba(216,180,119,0.4)',
    background: '#260B16',
    color: '#FFF5EA',
    fontSize: '15px'
  }

  const cardStyle = {
    background: 'rgba(255,255,255,0.055)',
    border: '1px solid rgba(216,180,119,0.22)',
    borderRadius: '16px',
    padding: '18px',
    marginTop: '15px'
  }

  const headingStyle = {
    color: '#F3D9B6',
    fontFamily: 'Georgia, serif',
    fontWeight: 400
  }

  useEffect(() => {
    async function restore() {
      const savedRoom = localStorage.getItem('nasha_sdelka_room')
      const { data } = await supabase.auth.getSession()
      const currentUser = data?.session?.user

      if (currentUser) setUser(currentUser)

      if (savedRoom && currentUser) {
        try {
          const parsed = JSON.parse(savedRoom)
          setRoom(parsed)
          setDisplayName(parsed.name || '')
          setScreen('joined')
          await loadGame(parsed.id)
        } catch {
          localStorage.removeItem('nasha_sdelka_room')
        }
      }
    }

    restore()
  }, [])

  async function ensureAuth() {
    const { data } = await supabase.auth.getSession()

    if (data?.session?.user) {
      setUser(data.session.user)
      return data.session.user
    }

    const { data: authData, error } = await supabase.auth.signInAnonymously()
    if (error) throw error

    setUser(authData.user)
    return authData.user
  }

  async function loadGame(roomId) {
    const { data, error } = await supabase.rpc('deal_get_state', {
      p_room_id: roomId
    })

    if (error) throw error

    setGame(data)
    return data
  }

  async function createRoom() {
    if (!displayName.trim() || !/^\d{4,8}$/.test(pin)) {
      setMessage('Введи имя и личный PIN из 4–8 цифр.')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      await ensureAuth()

      const { data, error } = await supabase.rpc('create_game_room', {
        p_display_name: displayName.trim(),
        p_pin: pin
      })

      if (error) throw error

      const created = Array.isArray(data) ? data[0] : data
      const newRoom = {
        id: created.room_id,
        code: created.room_code,
        name: displayName.trim()
      }

      setRoom(newRoom)
      localStorage.setItem('nasha_sdelka_room', JSON.stringify(newRoom))
      setScreen('created')
    } catch (error) {
      setMessage(error.message || 'Не удалось создать комнату.')
    } finally {
      setLoading(false)
    }
  }

  async function makeInvite() {
    setLoading(true)
    setMessage('')

    try {
      const { data, error } = await supabase.rpc('create_room_invite', {
        p_room_id: room.id
      })

      if (error) throw error

      setInviteCreated(String(data))
      setScreen('invite')
    } catch (error) {
      setMessage(error.message || 'Не удалось создать приглашение.')
    } finally {
      setLoading(false)
    }
  }

  async function joinRoom() {
    const cleanCode = roomCode.trim().toUpperCase()
    const cleanInvite = invitePin.trim()

    if (
      !displayName.trim() ||
      !/^[A-F0-9]{8}$/.test(cleanCode) ||
      !/^\d{8}$/.test(cleanInvite) ||
      !/^\d{4,8}$/.test(pin)
    ) {
      setMessage('Проверь код комнаты, PIN приглашения, имя и личный PIN.')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      await ensureAuth()

      const { data, error } = await supabase.rpc('join_game_room', {
        p_room_code: cleanCode,
        p_invite_pin: cleanInvite,
        p_display_name: displayName.trim(),
        p_pin: pin
      })

      if (error) throw error
      if (!data) throw new Error('Не удалось войти в комнату.')

      const newRoom = {
        id: data,
        code: cleanCode,
        name: displayName.trim()
      }

      setRoom(newRoom)
      localStorage.setItem('nasha_sdelka_room', JSON.stringify(newRoom))
      setScreen('joined')
      await loadGame(data)
    } catch (error) {
      setMessage(error.message || 'Не удалось войти в комнату.')
    } finally {
      setLoading(false)
    }
  }

  async function refreshGame() {
    if (!room?.id) return

    try {
      await loadGame(room.id)
      setMessage('Данные обновлены.')
    } catch (error) {
      setMessage(error.message || 'Не удалось обновить игру.')
    }
  }

  async function spinWheel() {
    if (!room?.id) return

    setSpinning(true)
    setMessage('')

    try {
      const { data, error } = await supabase.rpc('deal_spin', {
        p_room_id: room.id
      })

      if (error) throw error

      await loadGame(room.id)

      if (data?.title) {
        setMessage(`Колесо выбрало: ${data.title}`)
      }
    } catch (error) {
      setMessage(error.message || 'Не удалось запустить колесо.')
    } finally {
      setSpinning(false)
    }
  }

  async function completeMission(mission) {
    if (!mission) return

    setLoading(true)
    setMessage('')

    try {
      const { error } = await supabase.rpc('deal_complete', {
        p_room_id: room.id,
        p_mission_id: mission.id
      })

      if (error) throw error

      await loadGame(room.id)
      setMessage('Задание выполнено! Баллы начислены ❤️')
    } catch (error) {
      setMessage(error.message || 'Не удалось завершить задание.')
    } finally {
      setLoading(false)
    }
  }

  async function saveReflection(mission) {
    if (!mission || !reflection.trim()) {
      setMessage('Сначала напиши свои впечатления.')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      const { error } = await supabase.rpc('deal_save_reflection', {
        p_room_id: room.id,
        p_mission_id: mission.id,
        p_reflection: reflection.trim()
      })

      if (error) throw error

      setReflection('')
      await loadGame(room.id)
      setMessage('Твои впечатления сохранены.')
    } catch (error) {
      setMessage(error.message || 'Не удалось сохранить впечатления.')
    } finally {
      setLoading(false)
    }
  }

  async function addBonus() {
    if (!bonusDescription.trim() || !bonusPlayer) {
      setMessage('Напиши, за что начислить бонус, и выбери игрока.')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      const { error } = await supabase.rpc('deal_add_bonus', {
        p_room_id: room.id,
        p_description: bonusDescription.trim(),
        p_awarded_to: bonusPlayer
      })

      if (error) throw error

      setBonusDescription('')
      setBonusPlayer('')
      await loadGame(room.id)
      setMessage('Бонусный балл добавлен!')
    } catch (error) {
      setMessage(error.message || 'Не удалось добавить бонус.')
    } finally {
      setLoading(false)
    }
  }

  async function signAgreement() {
    if (!wish.trim()) {
      setMessage('Сначала напиши своё желание или обязательство.')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      const { error } = await supabase.rpc('deal_sign_agreement', {
        p_room_id: room.id,
        p_wish: wish.trim()
      })

      if (error) throw error

      setWish('')
      await loadGame(room.id)
      setMessage('Твоя подпись сохранена.')
    } catch (error) {
      setMessage(error.message || 'Не удалось подписать договор.')
    } finally {
      setLoading(false)
    }
  }

  async function copyInvite() {
    const text = `Код комнаты: ${room.code}\nPIN приглашения: ${inviteCreated}`

    try {
      await navigator.clipboard.writeText(text)
      setMessage('Коды скопированы.')
    } catch {
      setMessage('Не удалось скопировать. Перепиши коды вручную.')
    }
  }

  const members = game?.members || []
  const missions = game?.missions || []
  const bonuses = game?.bonuses || []
  const activeMission = missions.find(m => m.status === 'active')
  const completedMissions = missions.filter(m => m.status === 'completed')
  const agreement = game?.agreement
  const signatures = agreement?.signatures || {}
  const myReflection = (game?.my_reflections || []).find(
    r => r.mission_id === activeMission?.id
  )
  const partnerReflections = game?.partner_reflections || []
  const myMember = members.find(m => m.user_id === user?.id)
  const alreadySigned = Boolean(signatures[user?.id])
  const agreementLocked = Boolean(agreement?.locked_at)
  const myBonuses = bonuses.filter(b => b.awarded_to === user?.id)

  function playerName(id) {
    return members.find(m => m.user_id === id)?.display_name || 'Игрок'
  }

  function scoreFor(id) {
    return members.find(m => m.user_id === id)?.score || 0
  }

  function renderWelcome() {
    return (
      <>
        <div className="brand-mark">✦</div>
        <p className="eyebrow">ИГРА ДЛЯ ДВОИХ</p>
        <h1>Наша <span>сделка</span></h1>
        <p className="subtitle">80 заданий. Два игрока. Одна общая история.</p>

        <button style={buttonStyle} onClick={() => setScreen('create')}>
          Создать нашу комнату
        </button>
        <button style={secondaryStyle} onClick={() => setScreen('join')}>
          У меня есть приглашение
        </button>
      </>
    )
  }

  function renderCreate() {
    return (
      <div style={cardStyle}>
        <h2 style={headingStyle}>Начнём игру</h2>
        <label>Твоё имя</label>
        <input style={inputStyle} value={displayName}
          onChange={e => setDisplayName(e.target.value)} placeholder="Например, Вика" />
        <label>Твой личный PIN</label>
        <input style={inputStyle} type="password" inputMode="numeric"
          maxLength="8" value={pin} onChange={e => setPin(e.target.value)}
          placeholder="4–8 цифр" />
        <button style={buttonStyle} disabled={loading} onClick={createRoom}>
          {loading ? 'Создаём…' : 'Создать комнату'}
        </button>
        <button style={secondaryStyle} onClick={() => setScreen('welcome')}>Назад</button>
      </div>
    )
  }

  function renderCreated() {
    return (
      <div style={cardStyle}>
        <h2 style={headingStyle}>Комната создана ❤️</h2>
        <p>Код вашей комнаты:</p>
        <div className="code-display">{room?.code}</div>
        <p>Теперь создай приглашение для второго игрока.</p>
        <button style={buttonStyle} disabled={loading} onClick={makeInvite}>
          {loading ? 'Готовим приглашение…' : 'Создать приглашение'}
        </button>
      </div>
    )
  }

  function renderInvite() {
    return (
      <div style={cardStyle}>
        <h2 style={headingStyle}>Приглашение готово</h2>
        <p>Передай второму игроку оба кода:</p>
        <p>Код комнаты</p>
        <div className="code-display">{room?.code}</div>
        <p>PIN приглашения</p>
        <div className="code-display">{inviteCreated}</div>
        <p className="hint">Приглашение действует 24 часа и используется один раз.</p>
        <button style={buttonStyle} onClick={copyInvite}>Скопировать оба кода</button>
        <button style={secondaryStyle} onClick={() => {
          setScreen('joined')
          loadGame(room.id)
        }}>Перейти к игре</button>
      </div>
    )
  }

  function renderJoin() {
    return (
      <div style={cardStyle}>
        <h2 style={headingStyle}>Войти в игру</h2>
        <label>Твоё имя</label>
        <input style={inputStyle} value={displayName}
          onChange={e => setDisplayName(e.target.value)} placeholder="Например, Саша" />
        <label>Код комнаты</label>
        <input style={inputStyle} value={roomCode}
          onChange={e => setRoomCode(e.target.value.toUpperCase())}
          maxLength="8" placeholder="8 символов" />
        <label>PIN приглашения</label>
        <input style={inputStyle} inputMode="numeric" maxLength="8"
          value={invitePin} onChange={e => setInvitePin(e.target.value)}
          placeholder="8 цифр из приглашения" />
        <label>Твой личный PIN</label>
        <input style={inputStyle} type="password" inputMode="numeric"
          maxLength="8" value={pin} onChange={e => setPin(e.target.value)}
          placeholder="Придумай 4–8 цифр" />
        <button style={buttonStyle} disabled={loading} onClick={joinRoom}>
          {loading ? 'Входим…' : 'Войти в комнату'}
        </button>
        <button style={secondaryStyle} onClick={() => setScreen('welcome')}>Назад</button>
      </div>
    )
  }

  function renderTabs() {
    return (
      <div style={{ display: 'flex', gap: '7px', margin: '20px 0', flexWrap: 'wrap' }}>
        {[
          ['game', 'Игра'],
          ['agreement', 'Договор'],
          ['piggy', 'Копилка']
        ].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} style={{
            flex: 1,
            minWidth: '80px',
            padding: '12px 8px',
            borderRadius: '10px',
            border: tab === key ? `1px solid ${gold}` : '1px solid #68404B',
            background: tab === key ? '#6A293E' : 'rgba(255,255,255,0.04)',
            color: '#FFF0E3',
            cursor: 'pointer'
          }}>{label}</button>
        ))}
      </div>
    )
  }

  function renderGame() {
    return (
      <>
        <div style={cardStyle}>
          <p className="eyebrow">ВАША ИГРА</p>
          <h2 style={headingStyle}>Сегодняшняя сделка</h2>
          <p>Выполнено заданий: {completedMissions.length} из 80</p>
          <div style={{
            height: '7px',
            background: '#260B16',
            borderRadius: '20px',
            overflow: 'hidden'
          }}>
            <div style={{
              width: `${Math.min(completedMissions.length / 80 * 100, 100)}%`,
              height: '100%',
              background: gold
            }} />
          </div>
          <button style={secondaryStyle} onClick={refreshGame}>Обновить игру</button>
        </div>

        <div style={cardStyle}>
          <h2 style={headingStyle}>Колесо заданий</h2>
          {activeMission ? (
            <>
              <p className="eyebrow">ВАШЕ ТЕКУЩЕЕ ЗАДАНИЕ</p>
              <h3 style={headingStyle}>{activeMission.title}</h3>
              {activeMission.category && <p>{activeMission.category}</p>}
              <p style={{ lineHeight: 1.7 }}>{activeMission.description}</p>
              <p className="hint">
                {activeMission.visibility === 'shared'
                  ? 'Общее задание для двоих'
                  : 'Личное задание'}
              </p>

              {activeMission.status === 'active' && (
                <button style={buttonStyle} disabled={loading}
                  onClick={() => completeMission(activeMission)}>
                  {loading ? 'Сохраняем…' : 'Мы выполнили задание'}
                </button>
              )}

              {activeMission.status === 'completed' && (
                <p>Задание выполнено!</p>
              )}

              <div style={{ marginTop: '18px' }}>
                <label>Твои впечатления от задания</label>
                <textarea style={{ ...inputStyle, minHeight: '90px' }}
                  value={reflection}
                  onChange={e => setReflection(e.target.value)}
                  placeholder="Что почувствовал(а)? Что запомнилось?" />
                <button style={secondaryStyle} disabled={loading}
                  onClick={() => saveReflection(activeMission)}>
                  Сохранить впечатления
                </button>
              </div>

              {myReflection && (
                <p className="hint">Твои впечатления уже сохранены.</p>
              )}
            </>
          ) : (
            <>
              <p>Колесо случайно выберет следующее задание из вашей игры.</p>
              <div style={{
                width: '150px',
                height: '150px',
                borderRadius: '50%',
                margin: '22px auto',
                border: `5px solid ${gold}`,
                background: 'radial-gradient(circle, #8B3B50, #35101F 70%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '55px',
                color: gold
              }}>✦</div>
              <button style={buttonStyle} disabled={spinning || members.length < 2}
                onClick={spinWheel}>
                {spinning ? 'Колесо вращается…' : 'КРУТИТЬ КОЛЕСО'}
              </button>
              {members.length < 2 && (
                <p className="hint">Для начала игры подключите второго игрока.</p>
              )}
            </>
          )}
        </div>

        <div style={cardStyle}>
          <h2 style={headingStyle}>Категории</h2>
          {categories.map(category => {
            const count = missions.filter(m =>
              m.category?.toUpperCase() === category &&
              m.status === 'completed'
            ).length

            return (
              <div key={category} style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '10px 0',
                borderBottom: '1px solid rgba(255,255,255,0.08)'
              }}>
                <span>{category}</span>
                <span style={{ color: gold }}>{count}/10</span>
              </div>
            )
          })}
        </div>
      </>
    )
  }

  function renderAgreement() {
    return (
      <>
        <div style={cardStyle}>
          <h2 style={headingStyle}>Ваш договор</h2>
          <p>Каждый из вас по очереди записывает своё желание или обязательство на случай проигрыша.</p>

          {members.map(member => (
            <div key={member.user_id} style={{
              padding: '12px',
              marginTop: '10px',
              borderRadius: '10px',
              background: 'rgba(255,255,255,0.04)'
            }}>
              <strong>{member.display_name}</strong>
              <p style={{ color: signatures[member.user_id] ? gold : '#BDA8A8' }}>
                {signatures[member.user_id] ? 'Подпись поставлена ✓' : 'Ожидаем подпись'}
              </p>
            </div>
          ))}

          {agreementLocked ? (
            <p style={{ color: gold, marginTop: '18px' }}>
              Договор подписан обоими игроками и закрыт для изменений.
            </p>
          ) : alreadySigned ? (
            <p>Ты уже подписал(а) договор. Ждём второго игрока.</p>
          ) : (
            <>
              <label>Твоё желание или обязательство</label>
              <textarea style={{ ...inputStyle, minHeight: '110px' }}
                value={wish}
                onChange={e => setWish(e.target.value)}
                placeholder="Я хочу, чтобы в случае моего проигрыша…" />
              <button style={buttonStyle} disabled={loading} onClick={signAgreement}>
                Подписать договор
              </button>
            </>
          )}
        </div>
      </>
    )
  }

  function renderPiggy() {
    return (
      <>
        <div style={cardStyle}>
          <h2 style={headingStyle}>Копилка воспоминаний</h2>
          <p>Здесь собираются выполненные задания и ваши впечатления.</p>

          {completedMissions.length === 0 && (
            <p className="hint">Пока здесь пусто. Выполните первое задание!</p>
          )}

          {completedMissions.map(mission => (
            <div key={mission.id} style={{
              padding: '13px 0',
              borderBottom: '1px solid rgba(255,255,255,0.1)'
            }}>
              <strong>{mission.title}</strong>
              <p className="hint">{mission.category}</p>
              <p className="hint">
                {mission.completed_at
                  ? new Date(mission.completed_at).toLocaleDateString('ru-RU')
                  : ''}
              </p>
              {partnerReflections
                .filter(r => r.mission_id === mission.id)
                .map((r, i) => (
                  <p key={i} style={{ color: '#E8C9B6' }}>
                    Впечатления второго игрока: {r.reflection}
                  </p>
                ))}
              {(game?.my_reflections || [])
                .filter(r => r.mission_id === mission.id)
                .map((r, i) => (
                  <p key={i} style={{ color: '#E8C9B6' }}>
                    Твои впечатления: {r.reflection}
                  </p>
                ))}
            </div>
          ))}
        </div>

        <div style={cardStyle}>
          <h2 style={headingStyle}>Бонусный балл</h2>
          <p>Можно добавить дополнительный балл за особенный поступок или сюрприз.</p>
          <label>За что начисляем бонус?</label>
          <input style={inputStyle} value={bonusDescription}
            onChange={e => setBonusDescription(e.target.value)}
            placeholder="Например, устроил сюрприз" />
          <label>Кому начислить?</label>
          <select style={inputStyle} value={bonusPlayer}
            onChange={e => setBonusPlayer(e.target.value)}>
            <option value="">Выбери игрока</option>
            {members.map(member => (
              <option key={member.user_id} value={member.user_id}>
                {member.display_name}
              </option>
            ))}
          </select>
          <button style={buttonStyle} disabled={loading} onClick={addBonus}>
            Начислить бонус
          </button>

          {bonuses.length > 0 && (
            <div style={{ marginTop: '18px' }}>
              <h3 style={headingStyle}>История бонусов</h3>
              {bonuses.map(bonus => (
                <p key={bonus.id}>
                  +1 {playerName(bonus.awarded_to)} — {bonus.description}
                </p>
              ))}
            </div>
          )}
        </div>
      </>
    )
  }

  function renderScores() {
    return (
      <div style={{ ...cardStyle, display: 'flex', gap: '10px' }}>
        {members.map(member => (
          <div key={member.user_id} style={{ flex: 1, textAlign: 'center' }}>
            <p>{member.display_name}</p>
            <div style={{ fontSize: '32px', color: gold }}>
              {member.score || 0}
            </div>
            <small>баллов</small>
          </div>
        ))}
      </div>
    )
  }

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <section className="panel">
        {screen === 'welcome' && renderWelcome()}
        {screen === 'create' && renderCreate()}
        {screen === 'created' && renderCreated()}
        {screen === 'invite' && renderInvite()}
        {screen === 'join' && renderJoin()}

        {screen === 'joined' && (
          <>
            <div className="brand-mark">✦</div>
            <p className="eyebrow">ВАША ИСТОРИЯ</p>
            <h1>Наша <span>сделка</span></h1>
            <p className="subtitle">Комната {room?.code}</p>

            {renderScores()}
            {renderTabs()}

            {tab === 'game' && renderGame()}
            {tab === 'agreement' && renderAgreement()}
            {tab === 'piggy' && renderPiggy()}

            <button style={secondaryStyle} onClick={refreshGame}>
              Обновить данные
            </button>
          </>
        )}

        {message && (
          <p className="message" style={{
            padding: '12px',
            marginTop: '15px',
            borderRadius: '10px',
            background: 'rgba(216,180,119,0.1)',
            color: '#F2D9B8'
          }}>{message}</p>
        )}

        <div className="panel-footer">ВАША ИСТОРИЯ НАЧИНАЕТСЯ ЗДЕСЬ</div>
      </section>
    </main>
  )
}
