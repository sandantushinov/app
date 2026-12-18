import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  CircleHelp,
  Download,
  Droplets,
  History,
  Home as HomeIcon,
  ImagePlus,
  Images,
  Info,
  Leaf,
  Lightbulb,
  MapPin,
  Microscope,
  RotateCcw,
  ScanLine,
  Search,
  ShieldCheck,
  Sprout,
  Trash2,
  UserRound,
  Wind,
  X,
} from 'lucide-react'
import './App.css'
import {
  CROP_LABELS,
  DISEASES,
  SAMPLES,
  createResult,
} from './data'
import type { Crop, Draft, ScanRecord } from './data'

type Tab = 'home' | 'history' | 'guide' | 'profile'
type View = Tab | 'preview' | 'analyzing' | 'result'
type ModalName = 'source' | 'tips' | 'about' | 'install' | 'clear' | null

type InstallPrompt = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const STEPS = [
  'Проверяем качество снимка',
  'Выделяем визуальные признаки',
  'Сравниваем с демонстрационными образцами',
  'Готовим рекомендации',
]

function readRecords(): ScanRecord[] {
  try {
    const saved = localStorage.getItem('agrolist-records')
    return saved ? JSON.parse(saved) : []
  } catch {
    return []
  }
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

async function preparePhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Выберите файл изображения')
  if (file.size > 15 * 1024 * 1024) throw new Error('Файл слишком большой. Выберите фото до 15 МБ')
  const original = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Не удалось прочитать фотографию'))
    reader.readAsDataURL(file)
  })
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const item = new Image()
    item.onload = () => resolve(item)
    item.onerror = () => reject(new Error('Не удалось открыть изображение'))
    item.src = original
  })
  const scale = Math.min(1, 900 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.76)
}

function Modal({ title, children, onClose, sheet = false }: {
  title: string
  children: ReactNode
  onClose: () => void
  sheet?: boolean
}) {
  return (
    <div className={`modal-backdrop ${sheet ? 'modal-backdrop--sheet' : ''}`} onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className={sheet ? 'sheet' : 'modal'} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-heading">
          <h2 id="modal-title">{title}</h2>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Закрыть">
            <X size={21} />
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}

export default function App() {
  const [view, setView] = useState<View>('home')
  const [activeTab, setActiveTab] = useState<Tab>('home')
  const [modal, setModal] = useState<ModalName>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [result, setResult] = useState<ScanRecord | null>(null)
  const [records, setRecords] = useState<ScanRecord[]>(readRecords)
  const [analysisStep, setAnalysisStep] = useState(0)
  const [toast, setToast] = useState('')
  const [query, setQuery] = useState('')
  const [cropFilter, setCropFilter] = useState<Crop | 'all'>('all')
  const [historyFilter, setHistoryFilter] = useState<'all' | 'demo' | 'upload'>('all')
  const [expandedDisease, setExpandedDisease] = useState<string | null>('late-blight')
  const [showTips, setShowTips] = useState(() => localStorage.getItem('agrolist-tips') !== 'off')
  const [fileLoading, setFileLoading] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setModal(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const onInstall = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPrompt)
    }
    window.addEventListener('beforeinstallprompt', onInstall)
    return () => window.removeEventListener('beforeinstallprompt', onInstall)
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (view !== 'analyzing' || !draft) return
    setAnalysisStep(0)
    const interval = window.setInterval(() => {
      setAnalysisStep((step) => Math.min(step + 1, STEPS.length - 1))
    }, 650)
    const finish = window.setTimeout(() => {
      setResult(createResult(draft))
      setView('result')
    }, 2850)
    return () => {
      window.clearInterval(interval)
      window.clearTimeout(finish)
    }
  }, [view, draft])

  const navigate = (tab: Tab) => {
    setActiveTab(tab)
    setView(tab)
    setModal(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const chooseDraft = (next: Draft) => {
    setDraft(next)
    setModal(null)
    setView('preview')
    window.scrollTo({ top: 0 })
  }

  const chooseSample = (index: number) => {
    const sample = SAMPLES[index]
    chooseDraft({ image: sample.image, crop: sample.crop, field: sample.field, source: 'demo' })
  }

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setFileLoading(true)
    try {
      const image = await preparePhoto(file)
      chooseDraft({ image, crop: 'tomato', field: '', source: 'upload' })
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Не удалось загрузить фотографию')
    } finally {
      setFileLoading(false)
    }
  }

  const saveResult = () => {
    if (!result || records.some((item) => item.id === result.id)) return
    const next = [result, ...records].slice(0, 12)
    try {
      localStorage.setItem('agrolist-records', JSON.stringify(next))
      setRecords(next)
      setToast('Проверка сохранена в журнале')
    } catch {
      setToast('Хранилище браузера заполнено. Удалите старые записи и повторите.')
    }
  }

  const clearHistory = () => {
    localStorage.removeItem('agrolist-records')
    setRecords([])
    setModal(null)
    setToast('Журнал очищен')
  }

  const toggleTips = () => {
    const next = !showTips
    setShowTips(next)
    localStorage.setItem('agrolist-tips', next ? 'on' : 'off')
  }

  const installApp = async () => {
    if (installPrompt) {
      await installPrompt.prompt()
      const choice = await installPrompt.userChoice
      if (choice.outcome === 'accepted') setInstallPrompt(null)
    } else {
      setModal('install')
    }
  }

  const currentDisease = result ? DISEASES.find((item) => item.id === result.diseaseId) : null
  const resultIsSaved = result ? records.some((item) => item.id === result.id) : false
  const filteredDiseases = DISEASES.filter((disease) => {
    const cropMatches = cropFilter === 'all' || disease.crops.includes(cropFilter)
    const text = `${disease.name} ${disease.latin} ${disease.short}`.toLowerCase()
    return cropMatches && text.includes(query.toLowerCase().trim())
  })
  const filteredRecords = records.filter((item) => historyFilter === 'all' || item.source === historyFilter)

  return (
    <div className="site-shell">
      <a className="skip-link" href="#main-content">Перейти к содержимому</a>
      <div className="app-frame">
        <input ref={cameraRef} className="visually-hidden" type="file" accept="image/*" capture="environment" onChange={handleFile} aria-label="Сделать фотографию" />
        <input ref={galleryRef} className="visually-hidden" type="file" accept="image/*" onChange={handleFile} aria-label="Выбрать фотографию" />

        <main id="main-content" className={`app-main ${['preview', 'analyzing', 'result'].includes(view) ? 'app-main--flow' : ''}`}>
          {view === 'home' && (
            <div className="screen screen-enter">
              <header className="home-header">
                <button className="brand" type="button" onClick={() => navigate('home')} aria-label="АгроЛист, на главную">
                  <Sprout size={28} strokeWidth={1.8} />
                  <span>АгроЛист</span>
                </button>
                <button className="icon-button" type="button" onClick={() => setModal('about')} aria-label="О приложении">
                  <CircleHelp size={23} />
                </button>
              </header>

              <section className="home-intro" aria-labelledby="home-title">
                <p className="overline">Полевой помощник · прототип</p>
                <h1 id="home-title">Что с вашим<br />растением?</h1>
                <p>Сфотографируйте лист или плод. Прототип покажет, как может выглядеть предварительная диагностика.</p>
              </section>

              <section className="scan-hero" aria-label="Начать проверку растения">
                <img src="./images/potato-late-blight.jpg" alt="Лист картофеля с пятном — демонстрационный пример" />
                <div className="scan-hero__shade" />
                <span className="demo-label"><ScanLine size={14} /> Демо-анализ</span>
                <div className="focus-frame" aria-hidden="true"><i /><i /><i /><i /></div>
                <div className="scan-hero__caption">
                  <span>Один снимок</span>
                  <strong>Первые ориентиры<br />для осмотра</strong>
                </div>
              </section>

              <button className="primary-button primary-button--wide" type="button" onClick={() => setModal('source')} disabled={fileLoading}>
                <ScanLine size={21} />
                {fileLoading ? 'Подготавливаем фото…' : 'Проверить растение'}
                <ArrowRight size={20} />
              </button>

              <section className="photo-principles" aria-label="Советы для съёмки">
                <button type="button" onClick={() => setModal('tips')}><Leaf size={18} /><span>Один лист</span></button>
                <button type="button" onClick={() => setModal('tips')}><Lightbulb size={18} /><span>Мягкий свет</span></button>
                <button type="button" onClick={() => setModal('tips')}><ScanLine size={18} /><span>Чёткий фокус</span></button>
              </section>

              <section className="samples-section" aria-labelledby="samples-title">
                <div className="section-heading">
                  <div>
                    <p className="overline">Без своего фото</p>
                    <h2 id="samples-title">Попробуйте пример</h2>
                  </div>
                  <button className="text-button" type="button" onClick={() => setModal('tips')}>Как это работает</button>
                </div>
                <div className="sample-list">
                  {SAMPLES.map((sample, index) => (
                    <button className="sample-card" type="button" key={sample.image} onClick={() => chooseSample(index)}>
                      <img src={sample.image} alt="" />
                      <span>
                        <small>{CROP_LABELS[sample.crop]}</small>
                        <strong>{sample.label}</strong>
                      </span>
                      <ArrowRight size={19} />
                    </button>
                  ))}
                </div>
              </section>

              <div className="prototype-note">
                <Info size={18} />
                <p>Это демонстрация интерфейса. Реальное распознавание требует подключения обученной модели и проверки агрономом.</p>
              </div>
            </div>
          )}

          {view === 'history' && (
            <div className="screen screen-enter">
              <header className="page-header">
                <div>
                  <p className="overline">История на этом устройстве</p>
                  <h1>Журнал</h1>
                </div>
                <div className="header-mark"><History size={25} /></div>
              </header>

              <section className="journal-stats" aria-label="Статистика проверок">
                <div><strong>{records.length}</strong><span>всего проверок</span></div>
                <div><strong>{new Set(records.map((item) => item.crop)).size}</strong><span>культур в журнале</span></div>
              </section>

              <div className="filter-row" role="group" aria-label="Фильтр журнала">
                {([
                  ['all', 'Все'],
                  ['demo', 'Примеры'],
                  ['upload', 'Мои фото'],
                ] as const).map(([value, label]) => (
                  <button key={value} type="button" className={historyFilter === value ? 'filter-chip active' : 'filter-chip'} onClick={() => setHistoryFilter(value)} aria-pressed={historyFilter === value}>{label}</button>
                ))}
              </div>

              {filteredRecords.length > 0 ? (
                <section className="record-list" aria-label="Сохранённые проверки">
                  {filteredRecords.map((record) => {
                    const disease = DISEASES.find((item) => item.id === record.diseaseId)
                    return (
                      <button className="record-card" type="button" key={record.id} onClick={() => { setResult(record); setView('result'); window.scrollTo({ top: 0 }) }}>
                        <img src={record.image} alt="" />
                        <span className="record-card__content">
                          <small>{formatDate(record.createdAt)}</small>
                          <strong>{disease?.name}</strong>
                          <span>{CROP_LABELS[record.crop]} · {record.field}</span>
                          <em><AlertTriangle size={14} /> Совпадение {record.confidence}%</em>
                        </span>
                        <ArrowRight size={19} />
                      </button>
                    )
                  })}
                </section>
              ) : (
                <section className="empty-state">
                  <History size={38} strokeWidth={1.4} />
                  <h2>{records.length ? 'В этой категории пусто' : 'Здесь появятся проверки'}</h2>
                  <p>{records.length ? 'Выберите другой фильтр, чтобы увидеть сохранённые записи.' : 'После демонстрационного анализа сохраните результат, чтобы вернуться к нему позже.'}</p>
                  <button className="secondary-button" type="button" onClick={() => records.length ? setHistoryFilter('all') : navigate('home')}>
                    {records.length ? 'Показать все' : 'Перейти к проверке'}
                  </button>
                </section>
              )}
              <p className="storage-note"><ShieldCheck size={16} /> Записи хранятся только в этом браузере и не синхронизируются между устройствами.</p>
            </div>
          )}

          {view === 'guide' && (
            <div className="screen screen-enter">
              <header className="page-header">
                <div>
                  <p className="overline">Визуальные признаки</p>
                  <h1>Справочник</h1>
                </div>
                <div className="header-mark"><BookOpen size={25} /></div>
              </header>

              <label className="search-field">
                <Search size={20} />
                <span className="visually-hidden">Поиск по справочнику</span>
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Болезнь или признак" type="search" />
                {query && <button type="button" onClick={() => setQuery('')} aria-label="Очистить поиск"><X size={18} /></button>}
              </label>

              <div className="filter-row filter-row--scroll" role="group" aria-label="Фильтр по культуре">
                <button type="button" className={cropFilter === 'all' ? 'filter-chip active' : 'filter-chip'} onClick={() => setCropFilter('all')} aria-pressed={cropFilter === 'all'}>Все культуры</button>
                {(Object.keys(CROP_LABELS) as Crop[]).map((crop) => (
                  <button type="button" key={crop} className={cropFilter === crop ? 'filter-chip active' : 'filter-chip'} onClick={() => setCropFilter(crop)} aria-pressed={cropFilter === crop}>{CROP_LABELS[crop]}</button>
                ))}
              </div>

              <p className="results-count">{filteredDiseases.length} {filteredDiseases.length === 1 ? 'материал' : 'материалов'}</p>
              {filteredDiseases.length > 0 ? (
                <section className="disease-list">
                  {filteredDiseases.map((disease) => {
                    const open = expandedDisease === disease.id
                    return (
                      <article className={open ? 'disease-item open' : 'disease-item'} key={disease.id}>
                        {open && disease.image && <img className="disease-item__image" src={disease.image} alt={`Пример симптомов: ${disease.name}`} />}
                        <button className="disease-item__toggle" type="button" onClick={() => setExpandedDisease(open ? null : disease.id)} aria-expanded={open}>
                          <span>
                            <small>{disease.crops.map((crop) => CROP_LABELS[crop]).join(' · ')}</small>
                            <strong>{disease.name}</strong>
                            <span>{disease.short}</span>
                          </span>
                          <ChevronDown size={21} />
                        </button>
                        {open && (
                          <div className="disease-item__details">
                            <h3>Признаки</h3><p>{disease.symptoms}</p>
                            <h3>Когда риск выше</h3><p>{disease.conditions}</p>
                            <h3>Что сделать сначала</h3>
                            <ul>{disease.actions.slice(0, 2).map((action) => <li key={action}>{action}</li>)}</ul>
                          </div>
                        )}
                      </article>
                    )
                  })}
                </section>
              ) : (
                <section className="empty-state empty-state--compact">
                  <Search size={34} />
                  <h2>Ничего не найдено</h2>
                  <p>Попробуйте другое название или сбросьте фильтр культуры.</p>
                  <button className="secondary-button" type="button" onClick={() => { setQuery(''); setCropFilter('all') }}>Сбросить фильтры</button>
                </section>
              )}
            </div>
          )}

          {view === 'profile' && (
            <div className="screen screen-enter">
              <header className="page-header">
                <div>
                  <p className="overline">Без регистрации</p>
                  <h1>Профиль</h1>
                </div>
                <div className="profile-avatar"><UserRound size={25} /></div>
              </header>

              <section className="profile-summary">
                <span className="profile-summary__icon"><Sprout size={30} /></span>
                <div><strong>Локальный профиль</strong><p>Настройки и журнал доступны на этом устройстве.</p></div>
              </section>

              <section className="profile-section" aria-labelledby="settings-title">
                <h2 id="settings-title">Настройки</h2>
                <div className="setting-row">
                  <div><strong>Подсказки при съёмке</strong><span>Показывать рекомендации перед анализом</span></div>
                  <button className={showTips ? 'switch on' : 'switch'} type="button" role="switch" aria-checked={showTips} onClick={toggleTips} aria-label="Подсказки при съёмке"><span /></button>
                </div>
                <button className="settings-link" type="button" onClick={installApp}>
                  <Download size={20} /><span><strong>Установить приложение</strong><small>Добавить на главный экран</small></span><ArrowRight size={19} />
                </button>
              </section>

              <section className="profile-section" aria-labelledby="data-title">
                <h2 id="data-title">Данные и информация</h2>
                <button className="settings-link" type="button" onClick={() => setModal('about')}>
                  <Info size={20} /><span><strong>О прототипе</strong><small>Возможности и ограничения</small></span><ArrowRight size={19} />
                </button>
                <button className="settings-link settings-link--danger" type="button" onClick={() => setModal('clear')} disabled={!records.length}>
                  <Trash2 size={20} /><span><strong>Очистить журнал</strong><small>{records.length ? `Удалить записи: ${records.length}` : 'Нет сохранённых записей'}</small></span><ArrowRight size={19} />
                </button>
              </section>
              <p className="version-label">АгроЛист · интерактивный прототип 1.0</p>
            </div>
          )}

          {view === 'preview' && draft && (
            <div className="screen screen-enter flow-screen">
              <header className="flow-header">
                <button className="icon-button" type="button" onClick={() => navigate('home')} aria-label="Вернуться на главную"><ChevronLeft size={24} /></button>
                <strong>Новая проверка</strong>
                <span className="flow-step">1 / 3</span>
              </header>

              <div className="preview-photo">
                <img src={draft.image} alt="Загруженная фотография растения" />
                <div className="focus-frame" aria-hidden="true"><i /><i /><i /><i /></div>
                <button className="photo-replace" type="button" onClick={() => setModal('source')}><RotateCcw size={17} /> Заменить</button>
              </div>

              <section className="form-section">
                <label className="field-label" htmlFor="crop-select">Культура на фотографии</label>
                <div className="select-wrap">
                  <Leaf size={20} />
                  <select id="crop-select" value={draft.crop} onChange={(event) => setDraft({ ...draft, crop: event.target.value as Crop })}>
                    {(Object.keys(CROP_LABELS) as Crop[]).map((crop) => <option value={crop} key={crop}>{CROP_LABELS[crop]}</option>)}
                  </select>
                  <ChevronDown size={19} />
                </div>
                <label className="field-label" htmlFor="field-input">Участок <span>необязательно</span></label>
                <div className="input-wrap">
                  <MapPin size={20} />
                  <input id="field-input" value={draft.field} onChange={(event) => setDraft({ ...draft, field: event.target.value })} placeholder="Например, теплица № 1" maxLength={60} />
                </div>
              </section>

              {showTips && (
                <section className="quality-panel" aria-labelledby="quality-title">
                  <div className="quality-panel__heading"><CheckCircle2 size={21} /><h2 id="quality-title">Перед проверкой</h2></div>
                  <p>Убедитесь, что симптом занимает заметную часть кадра и не размыт. Выбор культуры влияет на демонстрационный результат.</p>
                </section>
              )}

              <div className="demo-disclosure"><Info size={18} /><p>Сейчас запустится имитация анализа, а не нейросетевая диагностика.</p></div>
              <button className="primary-button primary-button--wide" type="button" onClick={() => setView('analyzing')}>
                <Microscope size={21} /> Запустить демо-анализ <ArrowRight size={20} />
              </button>
            </div>
          )}

          {view === 'analyzing' && draft && (
            <div className="screen flow-screen analysis-screen">
              <header className="flow-header">
                <button className="icon-button" type="button" onClick={() => setView('preview')} aria-label="Отменить анализ"><X size={23} /></button>
                <strong>Демо-анализ</strong>
                <span className="flow-step">2 / 3</span>
              </header>
              <div className="analysis-visual">
                <img src={draft.image} alt="Анализируемая фотография" />
                <div className="analysis-grid" aria-hidden="true" />
                <div className="focus-frame" aria-hidden="true"><i /><i /><i /><i /></div>
                <div className="scan-beam" aria-hidden="true" />
                <span className="analysis-live"><i /> Идёт проверка</span>
              </div>
              <section className="analysis-progress" aria-live="polite">
                <p className="overline">{CROP_LABELS[draft.crop]}</p>
                <h1>{STEPS[analysisStep]}</h1>
                <div className="progress-track" role="progressbar" aria-label="Прогресс анализа" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(((analysisStep + 1) / STEPS.length) * 100)}>
                  <span style={{ width: `${((analysisStep + 1) / STEPS.length) * 100}%` }} />
                </div>
                <ol className="analysis-steps">
                  {STEPS.map((step, index) => (
                    <li className={index < analysisStep ? 'done' : index === analysisStep ? 'current' : ''} key={step}>
                      <span>{index < analysisStep ? <Check size={15} /> : index + 1}</span>{step}
                    </li>
                  ))}
                </ol>
              </section>
              <p className="analysis-footnote">Обычно здесь подключается модель компьютерного зрения. В прототипе результат сформирован заранее.</p>
            </div>
          )}

          {view === 'result' && result && currentDisease && (
            <div className="screen screen-enter flow-screen result-screen">
              <header className="flow-header">
                <button className="icon-button" type="button" onClick={() => navigate('home')} aria-label="Вернуться на главную"><ChevronLeft size={24} /></button>
                <strong>Результат проверки</strong>
                <span className="flow-step">3 / 3</span>
              </header>

              <div className="result-photo">
                <img src={result.image} alt={`Фотография: ${CROP_LABELS[result.crop]}`} />
                <span className="status-badge"><AlertTriangle size={16} /> Требует внимания</span>
                <span className="result-photo__demo">Демонстрационный результат</span>
              </div>

              <section className="diagnosis-block" aria-labelledby="diagnosis-title">
                <div className="score-ring" role="img" aria-label={`Совпадение с демонстрационным образцом ${result.confidence} процентов`}>
                  <svg viewBox="0 0 120 120" aria-hidden="true">
                    <circle className="score-ring__base" cx="60" cy="60" r="52" />
                    <circle className="score-ring__value" cx="60" cy="60" r="52" strokeDasharray="326.73" strokeDashoffset={326.73 * (1 - result.confidence / 100)} />
                  </svg>
                  <span><strong>{result.confidence}%</strong><small>совпадение</small></span>
                </div>
                <div className="diagnosis-copy">
                  <p>{CROP_LABELS[result.crop]}</p>
                  <h1 id="diagnosis-title">{currentDisease.name}</h1>
                  <em>{currentDisease.latin}</em>
                </div>
              </section>

              <section className="result-meta" aria-label="Сведения о проверке">
                <div><MapPin size={18} /><span><small>Участок</small><strong>{result.field}</strong></span></div>
                <div><CalendarDays size={18} /><span><small>Дата</small><strong>{formatDate(result.createdAt)}</strong></span></div>
              </section>

              <section className="result-section" aria-labelledby="symptoms-title">
                <h2 id="symptoms-title">Что видно на фото</h2>
                <p>{currentDisease.symptoms}</p>
              </section>

              <section className="result-section" aria-labelledby="actions-title">
                <div className="section-heading section-heading--simple"><h2 id="actions-title">Что сделать сейчас</h2><span>3 шага</span></div>
                <div className="action-list">
                  {currentDisease.actions.map((action, index) => {
                    const ActionIcon = index === 0 ? ShieldCheck : index === 1 ? Droplets : Microscope
                    return <div className="action-item" key={action}><ActionIcon size={22} /><p>{action}</p></div>
                  })}
                </div>
              </section>

              <div className="conditions-note"><Wind size={21} /><div><strong>Фактор риска</strong><p>{currentDisease.conditions}</p></div></div>

              <div className="medical-disclaimer"><Info size={19} /><p>Прототип не ставит диагноз и не назначает обработку. Перед применением средств защиты растений подтвердите заболевание у агронома.</p></div>

              <div className="result-actions">
                <button className="primary-button primary-button--wide" type="button" onClick={saveResult} disabled={resultIsSaved}>
                  {resultIsSaved ? <CheckCircle2 size={21} /> : <History size={21} />}
                  {resultIsSaved ? 'Сохранено в журнале' : 'Сохранить в журнал'}
                </button>
                {resultIsSaved ? (
                  <button className="secondary-button secondary-button--wide" type="button" onClick={() => navigate('history')}>Открыть журнал <ArrowRight size={19} /></button>
                ) : null}
                <button className="text-button text-button--center" type="button" onClick={() => { setDraft(null); setResult(null); navigate('home'); setModal('source') }}><RotateCcw size={17} /> Новая проверка</button>
              </div>
            </div>
          )}
        </main>

        {(['home', 'history', 'guide', 'profile'] as View[]).includes(view) && (
          <nav className="bottom-nav" aria-label="Основная навигация">
            {([
              ['home', 'Главная', HomeIcon],
              ['history', 'Журнал', History],
              ['guide', 'Справочник', BookOpen],
              ['profile', 'Профиль', UserRound],
            ] as const).map(([tab, label, Icon]) => (
              <button type="button" key={tab} className={activeTab === tab ? 'active' : ''} onClick={() => navigate(tab)} aria-current={activeTab === tab ? 'page' : undefined}>
                <Icon size={22} strokeWidth={activeTab === tab ? 2.2 : 1.7} /><span>{label}</span>
              </button>
            ))}
          </nav>
        )}
      </div>

      {modal === 'source' && (
        <Modal title="Добавить фотографию" onClose={() => setModal(null)} sheet>
          <p className="modal-lead">Снимите растение сейчас или выберите изображение из галереи.</p>
          <div className="source-options">
            <button type="button" onClick={() => cameraRef.current?.click()}><Camera size={24} /><span><strong>Камера</strong><small>Сделать новый снимок</small></span><ArrowRight size={19} /></button>
            <button type="button" onClick={() => galleryRef.current?.click()}><ImagePlus size={24} /><span><strong>Галерея</strong><small>Выбрать готовое фото</small></span><ArrowRight size={19} /></button>
            <button type="button" onClick={() => chooseSample(0)}><Images size={24} /><span><strong>Демо-пример</strong><small>Лист картофеля с симптомом</small></span><ArrowRight size={19} /></button>
          </div>
        </Modal>
      )}

      {modal === 'tips' && (
        <Modal title="Как получить хороший снимок" onClose={() => setModal(null)}>
          <div className="tip-list">
            <div><Leaf size={22} /><p><strong>Поместите один симптом в центр</strong>Уберите лишние предметы и по возможности выберите один лист или плод.</p></div>
            <div><Lightbulb size={22} /><p><strong>Используйте рассеянный свет</strong>Избегайте жёстких теней, бликов и съёмки против солнца.</p></div>
            <div><ScanLine size={22} /><p><strong>Держите камеру ровно</strong>Дождитесь фокусировки. Пятно должно быть заметным и чётким.</p></div>
          </div>
          <button className="primary-button primary-button--wide" type="button" onClick={() => setModal(null)}>Понятно <Check size={20} /></button>
        </Modal>
      )}

      {modal === 'about' && (
        <Modal title="О прототипе" onClose={() => setModal(null)}>
          <div className="about-content">
            <Sprout size={38} strokeWidth={1.5} />
            <p><strong>АгроЛист</strong> — концепт мобильного помощника для первичного осмотра сельскохозяйственных культур по фотографии.</p>
            <h3>Что уже работает</h3>
            <p>Загрузка и съёмка фото, выбор культуры, демонстрационный сценарий анализа, рекомендации, справочник и локальный журнал.</p>
            <h3>Что нужно для реального продукта</h3>
            <p>Обученная и валидированная модель компьютерного зрения, набор размеченных изображений, оценка ошибок и подключение к серверной части.</p>
            <div className="about-warning"><AlertTriangle size={19} /> Не используйте демонстрационный результат для назначения обработок.</div>
          </div>
        </Modal>
      )}

      {modal === 'install' && (
        <Modal title="Установить АгроЛист" onClose={() => setModal(null)}>
          <p className="modal-lead">Откройте меню браузера и выберите «Добавить на главный экран» или «Установить приложение».</p>
          <p className="modal-lead">На iPhone: «Поделиться» → «На экран “Домой”». Название пункта может отличаться в зависимости от браузера.</p>
          <button className="primary-button primary-button--wide" type="button" onClick={() => setModal(null)}>Понятно <Check size={20} /></button>
        </Modal>
      )}

      {modal === 'clear' && (
        <Modal title="Очистить журнал?" onClose={() => setModal(null)}>
          <p className="modal-lead">Все сохранённые проверки будут удалены из этого браузера. Отменить действие нельзя.</p>
          <div className="confirm-actions">
            <button className="secondary-button" type="button" onClick={() => setModal(null)}>Отмена</button>
            <button className="danger-button" type="button" onClick={clearHistory}><Trash2 size={19} /> Удалить</button>
          </div>
        </Modal>
      )}

      {toast && <div className="toast" role="status"><CheckCircle2 size={19} />{toast}</div>}
    </div>
  )
}
