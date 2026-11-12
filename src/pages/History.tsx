import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useUser } from "../lib/auth";
import { formatWeight } from "../lib/data";
import { formatMonthDay } from "../lib/dates";
import { readJSON, writeJSON } from "../lib/offline";
import { supabase } from "../lib/supabase";
import { amountField, formatAmount, specOf, type Spec } from "../lib/measures";

type Summary = {
  exercise_id: string;
  name: string;
  measure?: string;
  loaded?: boolean;
  distance_unit?: string;
  sessions: number;
  last_date: string;
  best_weight: number | null;
  last_top_weight: number | null;
  best_reps?: number | null;
  last_top_reps?: number | null;
  best_seconds?: number | null;
  last_top_seconds?: number | null;
  best_distance?: number | null;
  last_top_distance?: number | null;
};

/** The number to show for an exercise: weight if it has one, otherwise reps / time / distance. */
function figures(r: Summary, spec: Spec, unit: string) {
  if (spec.loaded && (r.last_top_weight !== null || r.best_weight !== null))
    return {
      last: formatWeight(r.last_top_weight),
      best: formatWeight(r.best_weight),
      unit,
    };
  const f = amountField(spec);
  const last =
    f === "reps"
      ? r.last_top_reps
      : f === "seconds"
        ? r.last_top_seconds
        : r.last_top_distance;
  const best =
    f === "reps"
      ? r.best_reps
      : f === "seconds"
        ? r.best_seconds
        : r.best_distance;
  const u =
    f === "reps"
      ? "reps"
      : f === "seconds"
        ? Math.max(last ?? 0, best ?? 0) >= 60
          ? "min"
          : "sec"
        : spec.distanceUnit;
  return {
    last: formatAmount(spec, last),
    best: formatAmount(spec, best),
    unit: u,
  };
}

export default function History() {
  const { userId, profile } = useUser();
  const unit = profile?.unit ?? "lb";
  const cacheKey = `wr:${userId}:summary`;
  const [rows, setRows] = useState<Summary[] | null>(() =>
    readJSON<Summary[] | null>(cacheKey, null),
  );
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    let alive = true;
    supabase.rpc("my_exercise_summary").then(({ data, error }) => {
      if (!alive) return;
      if (error) {
        if (!readJSON(cacheKey, null))
          setError(
            "You're offline and your history hasn't been saved on this phone yet.",
          );
        return;
      }
      setRows(data ?? []);
      writeJSON(cacheKey, data ?? []);
    });
    return () => {
      alive = false;
    };
  }, [cacheKey]);

  const shown = (rows ?? []).filter((r) =>
    r.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">History</h1>
        <p className="muted">Your top set from each session, by exercise.</p>
      </header>

      {error && <p className="banner">{error}</p>}
      {rows === null && !error && (
        <div
          className="loading-lines"
          aria-busy="true"
          aria-label="Loading history"
        />
      )}

      {rows && rows.length === 0 && (
        <div className="empty">
          <p className="empty-title">Nothing logged yet.</p>
          <p className="muted">
            Log a set in today's workout and it shows up here.
          </p>
          <Link to="/" className="btn">
            Go to today's workout
          </Link>
        </div>
      )}

      {rows && rows.length > 6 && (
        <label className="field search">
          <span className="sr-only">Find an exercise</span>
          <input
            type="search"
            placeholder="Find an exercise"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
      )}

      {shown.length > 0 && (
        <ul className="list">
          {shown.map((r) => {
            const f = figures(r, specOf(r), unit);
            return (
              <li key={r.exercise_id}>
                <Link to={`/history/${r.exercise_id}`} className="list-row">
                  <span className="list-main">
                    <span className="list-title">{r.name}</span>
                    <span className="list-sub">
                      Last {formatMonthDay(r.last_date)}, {r.sessions}{" "}
                      {r.sessions === 1 ? "session" : "sessions"}
                    </span>
                  </span>
                  <span className="list-figure">
                    <span className="figure">{f.last}</span>
                    <span className="figure-unit">{f.unit}</span>
                    {f.best && f.best !== f.last && (
                      <span className="figure-sub">Best {f.best}</span>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
