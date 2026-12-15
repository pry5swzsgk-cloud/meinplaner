import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useHeute } from '../../hooks/zeit';
import { formatKurz, formatMonatName, formatTagMonat, zahl } from '../../lib/datum';
import { geloggteUebungen, gewichtsVerlauf, steigerung, workoutStatistik, type Messpunkt } from '../../lib/gym';
import { usePlaner } from '../../store';

const kg = (n: number) => `${zahl(n, n % 1 ? 1 : 0)} kg`;
const plusKg = (n: number) => (n > 0 ? `+${kg(n)}` : n < 0 ? `−${kg(-n)}` : '±0 kg');

/** Anzahl erledigter Workouts und Gewichtsverlauf je Übung. */
export function FortschrittTab() {
  const heute = useHeute();
  const workouts = usePlaner((s) => s.workouts);
  const vorlagen = usePlaner((s) => s.vorlagen);
  const loeschen = usePlaner((s) => s.workoutLoeschen);
  const stat = workoutStatistik(workouts, heute);
  const uebungen = useMemo(() => geloggteUebungen(workouts, vorlagen), [workouts, vorlagen]);
  const [gewaehlt, setGewaehlt] = useState<string>('');
  const aktiv = uebungen.find((u) => u.id === gewaehlt) ?? uebungen[0];
  const verlauf = useMemo(() => (aktiv ? gewichtsVerlauf(workouts, aktiv.id) : []), [workouts, aktiv]);
  const letzte = [...workouts].sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 8);

  if (workouts.length === 0) {
    return <p className="leer">Noch kein Workout erledigt. Sobald du im Gym-Widget „Workout erledigen“ speicherst, siehst du hier deinen Fortschritt.</p>;
  }

  return (
    <div className="fortschritt">
      <section aria-labelledby="fs-anzahl">
        <h3 id="fs-anzahl">Abgeschlossene Workouts</h3>
        <dl className="fortschritt__anzahl">
          <div>
            <dt>Insgesamt</dt>
            <dd>{stat.gesamt}</dd>
          </div>
          <div>
            <dt>Im {formatMonatName(heute)}</dt>
            <dd>{stat.diesenMonat}</dd>
          </div>
          <div>
            <dt>Diese Woche</dt>
            <dd>{stat.dieseWoche}</dd>
          </div>
        </dl>
      </section>

      {aktiv && (
        <section aria-labelledby="fs-gewicht">
          <div className="fortschritt__kopf">
            <h3 id="fs-gewicht">Gewicht über die Zeit</h3>
            <select value={aktiv.id} onChange={(e) => setGewaehlt(e.target.value)} aria-label="Übung wählen">
              {uebungen.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
          <p className="fortschritt__steigerung">
            {verlauf.length > 1 ? (
              <>
                <strong>{plusKg(steigerung(verlauf))}</strong> seit {formatKurz(verlauf[0].datum)} ({kg(verlauf[0].gewicht)} → {kg(verlauf[verlauf.length - 1].gewicht)})
              </>
            ) : (
              <>Ab dem zweiten Workout mit dieser Übung siehst du hier die Steigerung.</>
            )}
          </p>
          <GewichtsDiagramm verlauf={verlauf} name={aktiv.name} />
          <details className="tabellen-ansicht">
            <summary>Werte als Tabelle</summary>
            <table className="daten-tabelle">
              <thead>
                <tr>
                  <th scope="col">Datum</th>
                  <th scope="col">Gewicht</th>
                </tr>
              </thead>
              <tbody>
                {verlauf.map((p) => (
                  <tr key={p.datum}>
                    <td>{formatKurz(p.datum)}</td>
                    <td className="zahlen">{kg(p.gewicht)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
      )}

      <section aria-labelledby="fs-uebungen">
        <h3 id="fs-uebungen">Steigerung je Übung</h3>
        <table className="daten-tabelle">
          <thead>
            <tr>
              <th scope="col">Übung</th>
              <th scope="col">Start</th>
              <th scope="col">Aktuell</th>
              <th scope="col">Steigerung</th>
            </tr>
          </thead>
          <tbody>
            {uebungen.map((u) => {
              const v = gewichtsVerlauf(workouts, u.id);
              const s = steigerung(v);
              return (
                <tr key={u.id}>
                  <th scope="row">{u.name}</th>
                  <td className="zahlen">{kg(v[0].gewicht)}</td>
                  <td className="zahlen">{kg(v[v.length - 1].gewicht)}</td>
                  <td className={`zahlen${s > 0 ? ' plus' : ''}`}>{plusKg(s)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="fs-letzte">
        <h3 id="fs-letzte">Letzte Workouts</h3>
        <ul className="letzte-workouts">
          {letzte.map((w) => (
            <li key={w.id}>
              <span className="zahlen">{formatKurz(w.datum)}</span>
              <span>{w.vorlageName}</span>
              <button type="button" className="icon-knopf icon-knopf--leise" aria-label={`Workout vom ${formatKurz(w.datum)} löschen`} onClick={() => loeschen(w.id)}>
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Runde Achsenschritte (1, 2,5, 5, 10 …) mit einem halben Schritt Luft über und unter den Werten. */
function yAchse(werte: number[]): { ticks: number[] } {
  const min = Math.min(...werte);
  const max = Math.max(...werte);
  const spanne = Math.max(max - min, 4);
  const schritte = [1, 2.5, 5, 10, 20, 25, 50, 100];
  const schritt = schritte.find((s) => spanne / s <= 4) ?? 100;
  const unten = Math.max(0, Math.floor((min - schritt / 2) / schritt) * schritt);
  const oben = Math.ceil((max + schritt / 2) / schritt) * schritt;
  const ticks: number[] = [];
  for (let t = unten; t <= oben + 1e-9; t += schritt) ticks.push(Math.round(t * 10) / 10);
  return { ticks };
}

/** Eine Linie, keine Legende (nur eine Reihe), Wert am Ende direkt beschriftet, Tooltip beim Überfahren. */
function GewichtsDiagramm({ verlauf, name }: { verlauf: Messpunkt[]; name: string }) {
  if (verlauf.length === 0) return null;
  const daten = verlauf.map((p) => ({ ...p, label: formatTagMonat(p.datum) }));
  const letzter = daten.length - 1;
  const achse = yAchse(verlauf.map((p) => p.gewicht));
  return (
    <figure className="diagramm" aria-label={`Gewicht ${name} von ${kg(verlauf[0].gewicht)} bis ${kg(verlauf[letzter].gewicht)}`}>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={daten} margin={{ top: 16, right: 56, bottom: 4, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--linie)" strokeWidth={1} />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--linie)' }} tick={{ fill: 'var(--tinte-2)', fontSize: 12 }} minTickGap={16} />
          <YAxis
            width={44}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--tinte-2)', fontSize: 12 }}
            domain={[achse.ticks[0], achse.ticks[achse.ticks.length - 1]]}
            ticks={achse.ticks}
            tickFormatter={(w: number) => w.toLocaleString('de-DE', { maximumFractionDigits: 1 })}
          />
          <Tooltip
            cursor={{ stroke: 'var(--tinte-2)', strokeWidth: 1 }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as (Messpunkt & { label: string }) | undefined;
              if (!active || !p) return null;
              return (
                <div className="diagramm__tooltip">
                  <span>{formatKurz(p.datum)}</span>
                  <strong>{kg(p.gewicht)}</strong>
                </div>
              );
            }}
          />
          <Line
            type="linear"
            dataKey="gewicht"
            stroke="var(--anker)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            isAnimationActive={false}
            dot={{ r: 4, fill: 'var(--anker)', stroke: 'var(--flaeche)', strokeWidth: 2 }}
            activeDot={{ r: 6, fill: 'var(--anker)', stroke: 'var(--flaeche)', strokeWidth: 2 }}
            label={(props: { x?: number | string; y?: number | string; index?: number }) =>
              props.index === letzter ? (
                <text key="ende" x={Number(props.x) + 10} y={Number(props.y) + 4} className="diagramm__endwert">
                  {kg(verlauf[letzter].gewicht)}
                </text>
              ) : (
                <g key={`l${props.index}`} />
              )
            }
          />
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}
