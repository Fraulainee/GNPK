import React, { useEffect, useState } from "react";
import { FeedContext, useFeed } from "./liveFeed";

const POLL_MS = 2000; // the sensor sends every 5 s; ask often so none shows late

// One poller for the whole app
export function LiveData({ children }) {
  const [state, setState] = useState({ data: null, error: false });
  useEffect(() => {
    let timer;
    let stopped = false;
    let have = 0; // slot whose averages we already hold
    let averages = [];
    let today = [];
    const poll = async () => {
      try {
        const res = await fetch(`/api/water-level?have=${have}`);
        if (!res.ok) throw new Error(res.status);
        const data = await res.json();
        if (data.averages) {
          averages = data.averages;
          today = data.today ?? [];
          have = data.slot;
        }
        if (!stopped) setState({ data: { ...data, averages, today }, error: false });
      } catch {
        if (!stopped) setState((s) => ({ ...s, error: true }));
      }
      if (!stopped) timer = setTimeout(poll, POLL_MS);
    };
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);
  return <FeedContext.Provider value={state}>{children}</FeedContext.Provider>;
}

// Pages built on 5-minute averages wait here until there is at least one
export function NeedsAverages({ children }) {
  const { data, error } = useFeed();
  if (data?.averages.length) return children;
  return (
    <div className="pg db">
      <section className="db-card">
        <div className="db-card-title">No sensor data yet</div>
        <div className="db-card-sub">
          {error ? "Cannot reach the server." : data ? "The first 5-minute average appears at the next 5-minute mark." : "Loading…"}
        </div>
      </section>
    </div>
  );
}
