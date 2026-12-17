import { useMemo } from 'react';
import { Flame, Trophy, MapPin, EyeOff, Eye, Store, PlusCircle } from 'lucide-react';
import { formatINR, getLastNDaysKeys } from '../utils/calc';

function computeMemberStats(member, allExpenses, last7Keys) {
  const mine = allExpenses.filter((e) => e.memberId === member.id);
  const dailyBudget = Number(member.dailyBudget) || 350;

  const byDate = {};
  mine.forEach((e) => {
    if (e.date) byDate[e.date] = (byDate[e.date] || 0) + Number(e.amount || 0);
  });

  // Count consecutive under-budget days going backwards from today
  let streak = 0;
  let daysUnderBudget = 0;
  let total7Days = 0;
  let loggedDays = 0;

  for (let i = last7Keys.length - 1; i >= 0; i--) {
    const key = last7Keys[i].key;
    const spent = byDate[key] || 0;
    total7Days += spent;
    if (spent > 0) loggedDays++;
    if (spent <= dailyBudget) {
      daysUnderBudget++;
      if (streak === last7Keys.length - 1 - i) {
        streak++;
      }
    }
  }

  const dayStates = last7Keys.map((d) => {
    const spent = byDate[d.key] || 0;
    return spent > dailyBudget ? 'over' : 'on';
  });

  const disciplinePct = Math.round((daysUnderBudget / last7Keys.length) * 100);
  return {
    member,
    streak,
    disciplinePct,
    dayStates,
    total7Days,
    loggedDays,
    entryCount: mine.length,
    isMasked: Boolean(member.pin || member.hideAmountOnBoard),
  };
}

export function CrewBoardView({
  members,
  expenses,
  activeMember,
  onToggleHideAmount,
  onQuickLogPlace,
}) {
  const last7Keys = useMemo(() => getLastNDaysKeys(7), []);

  const leaderboard = useMemo(() => {
    return members
      .map((m) => computeMemberStats(m, expenses, last7Keys))
      .sort((a, b) => {
        if (b.disciplinePct !== a.disciplinePct) return b.disciplinePct - a.disciplinePct;
        if (b.streak !== a.streak) return b.streak - a.streak;
        return b.loggedDays - a.loggedDays;
      });
  }, [members, expenses, last7Keys]);

  // Personal top places for the active member
  const myTopPlaces = useMemo(() => {
    const map = new Map();
    expenses
      .filter((e) => e.memberId === activeMember?.id)
      .forEach((e) => {
        const rawPlace = (e.place || e.shopName || '').trim();
        if (!rawPlace) return;
        const key = rawPlace.toLowerCase();
        const curr = map.get(key) || { name: rawPlace, total: 0, visits: 0, isTabSpot: false };
        curr.total += Number(e.amount || 0);
        curr.visits += 1;
        if (e.paymentMode === 'Tab') curr.isTabSpot = true;
        map.set(key, curr);
      });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [expenses, activeMember]);

  // Crew-wide popular spots (only visit count & friend count — keeps personal ₹ private!)
  const crewSpots = useMemo(() => {
    const map = new Map();
    expenses.forEach((e) => {
      const rawPlace = (e.place || e.shopName || '').trim();
      if (!rawPlace) return;
      const key = rawPlace.toLowerCase();
      const curr = map.get(key) || { name: rawPlace, visits: 0, memberIds: new Set() };
      curr.visits += 1;
      curr.memberIds.add(e.memberId);
      map.set(key, curr);
    });
    return Array.from(map.values())
      .map((s) => ({ name: s.name, visits: s.visits, friendCount: s.memberIds.size }))
      .sort((a, b) => b.friendCount - a.friendCount || b.visits - a.visits);
  }, [expenses]);

  const maxMySpotTotal = Math.max(...myTopPlaces.map((p) => p.total), 1);

  return (
    <div className="column-stack">
      {/* Squad Streaks & Budget Leaderboard */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Trophy size={17} /> Squad Streaks &amp; Budget Board
            </h2>
            <span className="card-subtitle">
              7-day under-budget streaks &amp; discipline score across all {members.length} friends
            </span>
          </div>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => onToggleHideAmount(!activeMember?.hideAmountOnBoard)}
            title="Hide or show your 7-day ₹ total on the crew leaderboard"
          >
            {activeMember?.hideAmountOnBoard ? <Eye size={14} /> : <EyeOff size={14} />}
            {activeMember?.hideAmountOnBoard ? 'Show my ₹' : 'Hide my ₹'}
          </button>
        </div>

        <div className="leaderboard-list">
          {leaderboard.map((row, idx) => {
            const isMe = row.member.id === activeMember?.id;
            const badge =
              idx === 0
                ? 'Budget Boss'
                : row.streak >= 5
                ? 'Streak Leader'
                : row.disciplinePct >= 85
                ? 'On Track'
                : 'Active';

            return (
              <div key={row.member.id} className={`leaderboard-row ${isMe ? 'me' : ''}`}>
                <div className="leaderboard-left">
                  <span className={`rank-num ${idx === 0 ? 'top' : ''}`}>#{idx + 1}</span>
                  <span
                    className="avatar-dot avatar-lg"
                    style={{ backgroundColor: row.member.color }}
                  >
                    {row.member.name.slice(0, 1)}
                  </span>
                  <div>
                    <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {row.member.name}
                      {isMe && (
                        <span className="mode-badge" style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}>
                          You
                        </span>
                      )}
                      <span className="mode-badge">{badge}</span>
                    </div>
                    <div className="card-subtitle">
                      {row.isMasked && !isMe
                        ? 'Private ledger · ranked on discipline'
                        : `7d spend: ${formatINR(row.total7Days)} · ${row.entryCount} total entries`}
                    </div>
                    <div className="seg-bar-row" title="Last 7 days budget discipline">
                      {row.dayStates.map((st, sIdx) => (
                        <span key={sIdx} className={`seg-cell ${st}`} />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="leaderboard-right">
                  <div className="streak-pill" title="Consecutive days within daily budget">
                    <Flame size={14} />
                    <span className="mono">{row.streak}d</span>
                  </div>
                  <div style={{ textAlign: 'right', minWidth: 74 }}>
                    <div className="mono" style={{ fontWeight: 800, fontSize: 15 }}>
                      {row.disciplinePct}%
                    </div>
                    <span className="card-subtitle">discipline</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Top Places / Hangout Spots Analytics */}
      <div className="two-col-cards">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <MapPin size={16} /> {activeMember?.name}&apos;s Top Spots
              </h2>
              <span className="card-subtitle">Where your money goes most often</span>
            </div>
          </div>

          {myTopPlaces.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 12px' }}>
              <MapPin size={24} strokeWidth={1.6} />
              <p>Tag a shop or place when logging expenses to see your top spots here.</p>
            </div>
          ) : (
            <div className="cat-breakdown">
              {myTopPlaces.slice(0, 7).map((spot) => {
                const widthPct = Math.max(8, Math.round((spot.total / maxMySpotTotal) * 100));
                const avg = Math.round(spot.total / spot.visits);
                return (
                  <div key={spot.name} className="spot-row">
                    <div className="cat-row-top">
                      <span className="cat-row-name">
                        {spot.isTabSpot ? <Store size={13} /> : <MapPin size={13} />}
                        {spot.name}
                      </span>
                      <span className="mono" style={{ fontWeight: 700 }}>
                        {formatINR(spot.total)}
                      </span>
                    </div>
                    <div className="cat-bar-track" style={{ marginBottom: 4 }}>
                      <div
                        className="cat-bar-fill"
                        style={{ width: `${widthPct}%`, backgroundColor: 'var(--accent)' }}
                      />
                    </div>
                    <div className="card-subtitle" style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>
                        {spot.visits} {spot.visits === 1 ? 'visit' : 'visits'} · avg {formatINR(avg)}/visit
                      </span>
                      {spot.isTabSpot && <span>Shop Tab enabled</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Store size={16} /> Crew&apos;s Favorite Hangouts
              </h2>
              <span className="card-subtitle">Popular places across all {members.length} friends — tap to log</span>
            </div>
          </div>

          {crewSpots.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 12px' }}>
              <Store size={24} strokeWidth={1.6} />
              <p>Shared spots will appear automatically as your crew logs places.</p>
            </div>
          ) : (
            <div className="crew-spots-list">
              {crewSpots.slice(0, 8).map((spot) => (
                <div key={spot.name} className="crew-spot-item">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>{spot.name}</div>
                    <div className="card-subtitle">
                      {spot.friendCount} {spot.friendCount === 1 ? 'friend' : 'friends'} ·{' '}
                      {spot.visits} {spot.visits === 1 ? 'visit' : 'visits'}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '6px 10px', fontSize: 12 }}
                    onClick={() => onQuickLogPlace(spot.name)}
                  >
                    <PlusCircle size={13} /> Log here
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
