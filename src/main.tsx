import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowLeft, ArrowLeftRight, BadgeInfo, CalendarDays, CarFront, Check, ChevronDown, Clock3,
  Footprints, GraduationCap, LocateFixed, MapPin, MessageSquareText, Navigation, ParkingSquare,
  Route, ShieldCheck, Timer, type LucideIcon,
} from 'lucide-react';
import { CampusMap } from './CampusMap';
import { buildings, lots, origins, permits, type Permit } from './campus';
import { classDate, clock, datetimeInput, defaultTrip, formatClock, minutes, predict, resolveOrigin, weekdays, type Plan, type Trip } from './planner';
import './style.css';

type TripRecord = {
  id: string; trip: Trip; lot: string; classAt: string; startedAt: string; demo?: boolean;
  predictedMinutes: number; leaveBy: number;
  feedback?: { departedAt: string; arrivedAt: string; parkedAt: string; firstLotFull: boolean };
  skipped?: boolean;
};
const storeKey = 'aggieroute-trips-v1';
const initialPrediction = predict(defaultTrip);
const initialPlan = initialPrediction.plans[0];

function readTrips(): TripRecord[] {
  try {
    const data = JSON.parse(localStorage.getItem(storeKey) ?? '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function Mark() {
  return <span className="brand-mark"><Route size={23} strokeWidth={2.4} /></span>;
}

function PanelTitle({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return <h2 className="panel-title"><span className="panel-icon"><Icon size={18} /></span>{children}</h2>;
}

function BuildingPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const selection = buildings.find(building => building.id === value);
  const matches = buildings.filter(building => building.name.toLowerCase().includes(query.toLowerCase().trim()));
  function choose(building: typeof buildings[number]) {
    onChange(building.id);
    setQuery('');
    setOpen(false);
    setActive(-1);
  }
  function keys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      setActive(index => event.key === 'ArrowDown' ? Math.min(index + 1, matches.length - 1) : Math.max(0, index - 1));
    }
    if (event.key === 'Enter' && open) {
      event.preventDefault();
      const match = matches[active] ?? (matches.length === 1 ? matches[0] : undefined);
      if (match) choose(match);
      else if (!query) setOpen(false);
    }
    if (event.key === 'Escape') {
      setOpen(false);
      setQuery('');
      setActive(-1);
    }
  }
  return <div className="field building-field" ref={root} onBlur={event => {
    if (!root.current?.contains(event.relatedTarget as Node)) { setOpen(false); setQuery(''); setActive(-1); }
  }}>
    <label htmlFor={id}>Class building</label>
    <div className="input-shell">
      <GraduationCap size={18} />
      <input id={id} autoComplete="off" role="combobox" aria-expanded={open} aria-controls={`${id}-options`}
        aria-autocomplete="list" aria-activedescendant={open && matches[active] ? `${id}-${matches[active].id}` : undefined}
        value={open ? query : selection?.name ?? ''} placeholder={selection?.name ?? 'Search campus buildings'}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={keys}
        onChange={event => { setQuery(event.target.value); setActive(-1); setOpen(true); }} />
      <ChevronDown className="end-icon" size={16} />
    </div>
    {open && <ul id={`${id}-options`} className="building-options" role="listbox" aria-label="Campus buildings">
      {matches.map((building, index) => <li key={building.id} id={`${id}-${building.id}`} role="option"
        aria-selected={active === index || (active === -1 && value === building.id)} onMouseDown={event => event.preventDefault()}
        onClick={() => choose(building)}>{building.name}{value === building.id && <Check size={16} />}</li>)}
      {!matches.length && <li role="presentation" className="no-match">No matching buildings</li>}
    </ul>}
  </div>;
}

function SelectField({ id, label, icon: Icon, children, ...props }: {
  id: string; label: string; icon?: LucideIcon; children: ReactNode;
  value: string | number; onChange: (event: React.ChangeEvent<HTMLSelectElement>) => void;
}) {
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    <div className={`input-shell select-shell ${Icon ? 'with-icon' : ''}`}>
      {Icon && <Icon size={17} />}
      <select id={id} {...props}>{children}</select>
      <ChevronDown className="end-icon" size={16} />
    </div>
  </div>;
}

function TripForm({ onPlan }: { onPlan: (trip: Trip) => void }) {
  const [origin, setOrigin] = useState(origins[0].name);
  const [manualDrive, setManualDrive] = useState('');
  const [geoDrive, setGeoDrive] = useState<number>();
  const [locating, setLocating] = useState(false);
  const [locationStatus, setLocationStatus] = useState('');
  const locationRequest = useRef(0);
  const [building, setBuilding] = useState(defaultTrip.building);
  const [weekday, setWeekday] = useState(defaultTrip.weekday);
  const [time, setTime] = useState(defaultTrip.time);
  const [buffer, setBuffer] = useState(defaultTrip.buffer);
  const [permit, setPermit] = useState(defaultTrip.permit);
  const preset = resolveOrigin(origin);
  const custom = geoDrive === undefined && !preset && origin.trim().length > 0;

  function geolocate() {
    if (!navigator.geolocation) {
      setLocationStatus('Location is unavailable. Enter a starting area instead.');
      return;
    }
    setLocating(true);
    const request = ++locationRequest.current;
    setLocationStatus('Requesting your location…');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (request !== locationRequest.current) return;
      const distance = Math.hypot((coords.latitude - 36.077) * 111, (coords.longitude + 79.772) * 90);
      const areaDistance = Math.round(distance);
      setGeoDrive(Math.min(720, Math.max(4, Math.round(areaDistance * 2.4 + 5))));
      setOrigin('Current location');
      setLocating(false);
      setLocationStatus('Using a rough drive estimate from your current area.');
    }, () => {
      if (request !== locationRequest.current) return;
      setLocating(false);
      setLocationStatus('Couldn’t get your location. Enter a starting area instead.');
    }, { timeout: 7000, maximumAge: 0 });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const drive = geoDrive ?? preset?.drive ?? Number(manualDrive);
    if (!Number.isFinite(drive) || drive <= 0 || !origin.trim()) return;
    onPlan({ building, weekday, time, buffer, permit, drive, zone: preset?.zone ?? (geoDrive === undefined ? 'custom' : 'device-area') });
  }

  return <section className="panel trip-panel" aria-labelledby="trip-heading">
    <div id="trip-heading"><PanelTitle icon={Navigation}>Trip details</PanelTitle></div>
    <form onSubmit={submit}>
      <div className="field">
        <label htmlFor="origin">Starting point</label>
        <div className="input-shell">
          <MapPin size={18} />
          <input id="origin" required maxLength={150} autoComplete="off" list="origins" value={origin} placeholder="Enter an area or ZIP code"
            onChange={event => { locationRequest.current++; setLocating(false); setOrigin(event.target.value); setGeoDrive(undefined); setLocationStatus(''); }} />
          <datalist id="origins">{origins.map(item => <option key={item.zone} value={item.name} />)}</datalist>
        </div>
        <button className="location-button" type="button" disabled={locating} onClick={geolocate}><LocateFixed size={15} /> Use my location</button>
        {locationStatus && <p className="field-hint" role="status">{locationStatus}</p>}
      </div>
      {custom && <div className="field">
        <label htmlFor="drive">Estimated drive to campus (min)</label>
        <div className="input-shell"><CarFront size={17} /><input id="drive" type="number" aria-describedby="drive-hint" min="1" max="720" step="1" required value={manualDrive} onChange={event => setManualDrive(event.target.value)} /></div>
        <p className="field-hint" id="drive-hint">This starting point is outside the sample presets. Enter your own drive estimate.</p>
      </div>}
      <BuildingPicker value={building} onChange={setBuilding} />
      <div className="form-row">
        <SelectField id="weekday" label="Class day" icon={CalendarDays} value={weekday} onChange={event => setWeekday(Number(event.target.value))}>
          {[1, 2, 3, 4, 5, 6, 0].map(day => <option key={day} value={day}>{weekdays[day]}</option>)}
        </SelectField>
        <div className="field">
          <label htmlFor="time">Class starts</label>
          <div className="input-shell time-shell"><input id="time" type="time" required value={time} onChange={event => setTime(event.target.value)} /></div>
        </div>
      </div>
      <SelectField id="permit" label="Parking permit" icon={ParkingSquare} value={permit} onChange={event => setPermit(event.target.value as Permit)}>
        {permits.map(item => <option key={item}>{item}</option>)}
      </SelectField>
      <div className="field buffer-field">
        <div className="label-row"><label htmlFor="buffer">Arrival buffer</label><output htmlFor="buffer">{buffer} min</output></div>
        <input id="buffer" type="range" min="0" max="30" value={buffer} onChange={event => setBuffer(Number(event.target.value))}
          style={{ background: `linear-gradient(to right, #b78617 ${buffer / 30 * 100}%, #e4e9f0 ${buffer / 30 * 100}%)` }} />
        <div className="range-labels"><span>0 min</span><span>30 min</span></div>
      </div>
      <button type="submit" className="primary-button"><Navigation size={18} /> Get my leave-by time</button>
      <p className="privacy-note"><ShieldCheck size={16} /> Exact starting locations are never saved.</p>
    </form>
  </section>;
}

function LeaveCard({ trip, plan, recommended, source, confidence, onStart, started }: {
  trip: Trip; plan: Plan; recommended: boolean; source: string; confidence: string; onStart: () => void; started: boolean;
}) {
  const leave = clock(plan.leave);
  const parts: { icon: LucideIcon; label: string; value: number }[] = [
    { icon: CarFront, label: 'Drive', value: plan.drive }, { icon: ParkingSquare, label: 'Find parking', value: plan.search },
    { icon: Footprints, label: 'Walk', value: plan.walk }, { icon: Timer, label: 'Buffer', value: plan.buffer },
  ];
  return <section className="leave-card" aria-labelledby="leave-label">
    <div className="leave-top">
      <div className="leave-main">
        <div className="leave-caption"><Clock3 size={18} /><h2 id="leave-label">Leave by</h2></div>
        <div className="leave-time" aria-live="polite">{leave.time}<span>{leave.period}</span></div>
        <div className="leave-subtitle">{weekdays[(trip.weekday + (leave.previousDay ? 6 : 0)) % 7]}{leave.previousDay ? ' (previous day)' : ''} · Class at {formatClock(minutes(trip.time))}</div>
      </div>
      <div className="recommended-box">
        <div className="recommended-label"><ParkingSquare size={17} /> {recommended ? 'Recommended lot' : 'Selected lot'}</div>
        <strong>{plan.lot.name}</strong>
        <span>{plan.lot.area} · {plan.availability}</span>
      </div>
    </div>
    <div className="metric-grid">
      {parts.map(({ icon: Icon, label, value }) => <div className="metric" key={label}>
        <div className="metric-label"><Icon size={17} /> {label}</div>
        <div className="metric-value">{value} <span>min</span></div>
      </div>)}
    </div>
    <p className="calculation">Leave {plan.total} min before class, including {plan.buffer} min to arrive early.</p>
    <div className="leave-footer">
      <div className="prediction-meta"><span className="confidence"><span />{confidence} confidence</span><span>{source}</span></div>
      <button className="start-button" type="button" onClick={onStart}>{started ? <Check size={16} /> : <Navigation size={15} />}{started ? 'Trip details saved' : 'Start this trip'}</button>
    </div>
  </section>;
}

function Results({ trip, plan, onSelect }: { trip: Trip; plan: Plan; onSelect: (lot: string) => void }) {
  const plans = predict(trip).plans;
  return <div className="result-bottom">
    <section className="panel parking-panel">
      <PanelTitle icon={ArrowLeftRight}>Compare lots</PanelTitle>
      <div className="parking-list">
        {plans.map((option, index) => <button key={option.lot.id} type="button" aria-pressed={plan.lot.id === option.lot.id}
          className={`parking-option ${plan.lot.id === option.lot.id ? 'selected' : ''}`} onClick={() => onSelect(option.lot.id)}>
          <span className="select-dot" />
          <span className="option-main"><strong>{option.lot.name}</strong><span>{option.walk} min walk · {option.availability}</span></span>
          <span className="option-time"><strong>{formatClock(option.leave)}</strong>{index === 0 && <small>Best plan</small>}</span>
        </button>)}
      </div>
    </section>
    <section className="panel campus-panel">
      <PanelTitle icon={MapPin}>Campus walk</PanelTitle>
      <CampusMap lot={plan.lot} buildingId={trip.building} />
    </section>
  </div>;
}

const classFormat = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function FeedbackForm({ record, onSave, onSkip }: {
  record: TripRecord; onSave: (feedback: TripRecord['feedback']) => boolean; onSkip: () => boolean;
}) {
  const departure = record.demo ? new Date(new Date(record.classAt).getTime() - (record.predictedMinutes + record.trip.buffer) * 60_000) : new Date(record.startedAt);
  const arrival = record.demo ? new Date(new Date(record.classAt).getTime() - 4 * 60_000) : new Date(record.classAt);
  const [departed, setDeparted] = useState(datetimeInput(departure));
  const [arrived, setArrived] = useState(datetimeInput(arrival));
  const [parkedAt, setParkedAt] = useState(record.lot);
  const [full, setFull] = useState(record.demo ? 'no' : '');
  const [error, setError] = useState('');
  const now = datetimeInput(new Date());
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const start = new Date(departed);
    const end = new Date(arrived);
    if (end < start || end > new Date()) {
      setError('Enter an arrival after departure and before the present time.');
      return;
    }
    if (!onSave({ departedAt: start.toISOString(), arrivedAt: end.toISOString(), parkedAt, firstLotFull: full === 'yes' })) {
      setError('This browser couldn’t save your feedback.');
    }
  }
  return <form className="feedback-form" onSubmit={submit}>
    <div className="field">
      <label htmlFor="departed">When did you leave?</label>
      <div className="input-shell"><input id="departed" type="datetime-local" required max={now} value={departed} onChange={event => setDeparted(event.target.value)} /></div>
    </div>
    <SelectField id="parked" label="Where did you park?" value={parkedAt} onChange={event => setParkedAt(event.target.value)}>
      {lots.filter(lot => lot.permits.includes(record.trip.permit)).map(lot => <option key={lot.id} value={lot.id}>{lot.name}</option>)}
      <option value="other">Somewhere else</option>
    </SelectField>
    <fieldset className="radio-field">
      <legend>Was your first-choice lot full?</legend>
      <label><input type="radio" name="lot-full" value="yes" required checked={full === 'yes'} onChange={() => setFull('yes')} /> Yes</label>
      <label><input type="radio" name="lot-full" value="no" checked={full === 'no'} onChange={() => setFull('no')} /> No</label>
    </fieldset>
    <div className="field">
      <label htmlFor="arrived">When did you reach class?</label>
      <div className="input-shell"><input id="arrived" type="datetime-local" required max={now} value={arrived} onChange={event => setArrived(event.target.value)} /></div>
    </div>
    {error && <p role="alert" className="error-message">{error}</p>}
    <div className="feedback-actions">
      <button type="submit" className="primary-button"><Check size={18} /> Save feedback</button>
      <button type="button" className="text-button" onClick={() => { if (!onSkip()) setError('This browser couldn’t update your trip.'); }}>Skip for now</button>
    </div>
  </form>;
}

function Feedback({ records, update, onPlanner }: {
  records: TripRecord[]; update: (record: TripRecord) => boolean; onPlanner: () => void;
}) {
  const [now, setNow] = useState(Date.now());
  const [demo, setDemo] = useState<TripRecord>();
  const [openId, setOpenId] = useState<string>();
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const due = records.filter(record => !record.skipped && !record.feedback && new Date(record.classAt).getTime() <= now);
  const upcoming = records.filter(record => !record.skipped && !record.feedback && new Date(record.classAt).getTime() > now);
  const history = records.filter(record => record.feedback || record.skipped);
  const active = demo ?? due.find(record => record.id === openId) ?? due[0];

  function sample() {
    const classAt = new Date();
    classAt.setDate(classAt.getDate() - 1);
    classAt.setHours(9, 0, 0, 0);
    setDemo({
      id: crypto.randomUUID(), trip: { ...defaultTrip, weekday: classAt.getDay() }, lot: initialPlan.lot.id,
      classAt: classAt.toISOString(), startedAt: new Date(classAt.getTime() - initialPlan.total * 60_000).toISOString(),
      predictedMinutes: initialPlan.travel, leaveBy: initialPlan.leave, demo: true,
    });
    setNotice('');
  }

  function complete(record: TripRecord, action: 'save' | 'skip') {
    if (!update(record)) return false;
    setDemo(undefined);
    setOpenId(undefined);
    setNotice(action === 'save' ? 'Feedback saved on this device.' : 'Feedback skipped.');
    return true;
  }

  return <div className="feedback-grid">
    <section className="panel feedback-panel">
      <PanelTitle icon={MessageSquareText}>Post-trip feedback</PanelTitle>
      {notice && <p className="success-note" role="status"><Check size={17} />{notice}</p>}
      {active ? <>
        <p className="panel-intro">{active.demo ? 'Sample trip · ' : ''}{buildings.find(building => building.id === active.trip.building)?.name} · {classFormat.format(new Date(active.classAt))}</p>
        <FeedbackForm key={active.id} record={active}
          onSave={feedback => complete({ ...active, feedback }, 'save')}
          onSkip={() => complete({ ...active, skipped: true }, 'skip')} />
      </> : <>
        <p className="panel-intro">Feedback opens after the class start time for trips you’ve started.</p>
        <button className="primary-button" type="button" onClick={sample}><MessageSquareText size={18} /> Try a sample trip</button>
        <button className="text-button back-button" type="button" onClick={onPlanner}><ArrowLeft size={17} /> Back to planner</button>
      </>}
    </section>
    <section className="panel history-panel">
      <PanelTitle icon={CalendarDays}>Your trips</PanelTitle>
      {!records.length && <p className="panel-intro">Started trips and saved feedback will appear here.</p>}
      {due.map(record => <button type="button" className="trip-history-button" key={record.id} onClick={() => { setDemo(undefined); setOpenId(record.id); setNotice(''); }}>
        <strong>{buildings.find(building => building.id === record.trip.building)?.name}</strong><span>Feedback ready</span>
      </button>)}
      {[...upcoming, ...history].map(record => {
        const feedback = record.feedback;
        const duration = feedback ? Math.round((Date.parse(feedback.arrivedAt) - Date.parse(feedback.departedAt)) / 60000) : null;
        return <div key={record.id} className="history-row">
          <strong>{record.demo ? 'Sample · ' : ''}{buildings.find(building => building.id === record.trip.building)?.name}</strong>
          <span>{classFormat.format(new Date(record.classAt))}</span>
          <span>{feedback ? `Feedback saved · ${duration} min actual / ${record.predictedMinutes} min estimated` : record.skipped ? 'Feedback skipped' : 'Feedback opens after class starts'}</span>
        </div>;
      })}
    </section>
  </div>;
}

function App() {
  const [view, setView] = useState<'planner' | 'feedback'>('planner');
  const [trip, setTrip] = useState(defaultTrip);
  const [selected, setSelected] = useState(initialPlan.lot.id);
  const [records, setRecords] = useState(readTrips);
  const [notice, setNotice] = useState('');
  const prediction = predict(trip);
  const plan = prediction.plans.find(item => item.lot.id === selected) ?? prediction.plans[0];
  const chosenRecord = records.find(record => !record.demo && !record.skipped && !record.feedback && record.lot === plan.lot.id &&
    JSON.stringify(record.trip) === JSON.stringify(trip) && record.classAt === classDate(trip).toISOString());

  function update(record: TripRecord) {
    const next = [record, ...records.filter(item => item.id !== record.id)];
    try {
      localStorage.setItem(storeKey, JSON.stringify(next));
    } catch {
      return false;
    }
    setRecords(next);
    return true;
  }

  function start() {
    if (chosenRecord) {
      setView('feedback');
      return;
    }
    const record: TripRecord = {
      id: crypto.randomUUID(), trip, lot: plan.lot.id, classAt: classDate(trip).toISOString(), startedAt: new Date().toISOString(),
      predictedMinutes: plan.travel, leaveBy: plan.leave,
    };
    setNotice(update(record) ? `Trip saved. Feedback opens after class starts on ${classFormat.format(new Date(record.classAt))}.` : 'This browser couldn’t save your trip.');
  }

  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header">
      <div className="site-header-inner">
        <button type="button" className="brand" onClick={() => setView('planner')}><Mark /><span>Aggie<span className="brand-accent">Route</span></span></button>
        <nav aria-label="Main navigation">
          <button type="button" aria-current={view === 'planner' ? 'page' : undefined} onClick={() => setView('planner')}><Route size={17} /> Planner</button>
          <button type="button" aria-current={view === 'feedback' ? 'page' : undefined} onClick={() => setView('feedback')}><MessageSquareText size={17} /> Feedback</button>
        </nav>
        <span className="header-context">NC A&amp;T campus commute</span>
      </div>
    </header>
    <main id="main" className="page">
      <div className="page-heading">
        <div>
          <h1>{view === 'planner' ? 'Plan your campus commute' : 'How did your trip go?'}</h1>
          <p>{view === 'planner' ? 'Find out when to leave, where to park, and how long the walk will take.' : 'Record what happened on your trip and compare it with your plan.'}</p>
        </div>
        <div className="demo-label"><BadgeInfo size={17} /> Demo data</div>
      </div>
      <div className="demo-notice"><BadgeInfo size={17} /><span>Drive times, parking rules, and walking paths are sample estimates. Check official campus parking rules before you travel.</span></div>
      <div className="planner-grid" hidden={view !== 'planner'}>
        <TripForm onPlan={newTrip => { setTrip(newTrip); setSelected(predict(newTrip).plans[0].lot.id); setNotice(''); }} />
        <div className="result-column">
          <LeaveCard trip={trip} plan={plan} recommended={plan.lot.id === prediction.plans[0].lot.id}
            source={prediction.source} confidence={prediction.confidence} started={!!chosenRecord} onStart={start} />
          {notice && <p className="inline-notice" role="status">{notice}</p>}
          <Results trip={trip} plan={plan} onSelect={lot => { setSelected(lot); setNotice(''); }} />
        </div>
      </div>
      {view === 'feedback' && <Feedback records={records} update={update} onPlanner={() => setView('planner')} />}
      <footer className="site-footer"><span>AggieRoute</span><span>Commute planner prototype</span></footer>
    </main>
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
