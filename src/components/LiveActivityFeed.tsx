'use client';

import React, { useState, useMemo } from 'react';
import { Participant, ContestConfig, DayMoneyRoundResult } from '@/types/contest';
import { ESPNCompetitor, ESPNCourse, ESPNEventStatus } from '@/types/espn';
import {
  generateTournamentActivityEvents,
  ActivityEvent,
  ActivityEventType,
  ActivitySummaryLike,
} from '@/lib/activityFeed';
import { NormalizedPlayerSummary } from '@/lib/espn';
import {
  Radio,
  DollarSign,
  Flame,
  Trophy,
  Filter,
} from 'lucide-react';

export interface LiveActivityFeedProps {
  participants?: Participant[];
  competitors?: ESPNCompetitor[];
  contestConfig?: ContestConfig | null;
  eventStatus?: ESPNEventStatus | null;
  events?: ActivityEvent[];
  selectedEventId?: string;
  playerSummary?: NormalizedPlayerSummary | ActivitySummaryLike | null;
  playerSummaries?: Map<string, NormalizedPlayerSummary | ActivitySummaryLike>;
  dayMoneyResults?: DayMoneyRoundResult[];
  eventCourses?: ESPNCourse[] | null;
  loading?: boolean;
  className?: string;
}

type FilterType = 'all' | ActivityEventType;

interface FilterOption {
  id: FilterType;
  label: string;
  icon: React.ReactNode;
}

export function LiveActivityFeed({
  participants = [],
  competitors = [],
  contestConfig,
  eventStatus,
  events: initialEvents,
  selectedEventId,
  playerSummary,
  playerSummaries,
  dayMoneyResults,
  eventCourses,
  loading = false,
  className = '',
}: LiveActivityFeedProps) {
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  // Generate event feed from raw contest and tournament state
  const generatedEvents = useMemo(() => {
    if (initialEvents && initialEvents.length > 0) return initialEvents;
    return generateTournamentActivityEvents(
      participants,
      competitors,
      contestConfig,
      eventStatus,
      selectedEventId,
      playerSummaries ?? playerSummary,
      { eventCourses, dayMoneyResults }
    );
  }, [
    participants,
    competitors,
    contestConfig,
    eventStatus,
    selectedEventId,
    initialEvents,
    playerSummary,
    playerSummaries,
    eventCourses,
    dayMoneyResults,
  ]);

  const allEvents = initialEvents && initialEvents.length > 0 ? initialEvents : generatedEvents;

  const filteredEvents = useMemo(() => {
    if (activeFilter === 'all') return allEvents;
    return allEvents.filter((evt) => evt.type === activeFilter);
  }, [allEvents, activeFilter]);

  const visibleEvents = useMemo(() => {
    return isExpanded ? filteredEvents : filteredEvents.slice(0, 3);
  }, [filteredEvents, isExpanded]);

  const filterOptions: FilterOption[] = [
    { id: 'all', label: 'All', icon: <Filter className="w-3.5 h-3.5" /> },
    { id: 'day_money', label: 'Day Money', icon: <DollarSign className="w-3.5 h-3.5" /> },
    { id: 'drafted_leader', label: 'Drafted Leaders', icon: <Trophy className="w-3.5 h-3.5" /> },
    { id: 'eagle', label: 'Eagles', icon: <Flame className="w-3.5 h-3.5" /> },
  ];

  if (loading) {
    return (
      <div className={`p-card rounded-xl bg-surface-container-low border border-outline-variant space-y-4 shadow-xs animate-pulse ${className}`}>
        <div className="flex items-center justify-between border-b border-outline-variant pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-surface-container-high" />
            <div className="h-5 w-40 bg-surface-container-high rounded" />
          </div>
          <div className="h-6 w-24 bg-surface-container-high rounded-full" />
        </div>
        <div className="flex gap-2 flex-wrap">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-7 w-20 bg-surface-container-high rounded-lg" />
          ))}
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-16 bg-surface-container-lowest rounded-xl border border-outline-variant/60"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-xl bg-surface-container-low border border-outline-variant p-card space-y-4 shadow-xs ${className}`}>
      {/* Card Header */}
      <div className="flex items-center justify-between border-b border-outline-variant pb-3 flex-wrap gap-2">
        <h3 className="text-sm font-black uppercase tracking-wider text-on-surface">
          Live Activity Feed
        </h3>
      </div>

      {/* Filter Buttons */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {filterOptions.map((opt) => {
          const isActive = activeFilter === opt.id;
          const count =
            opt.id === 'all'
              ? allEvents.length
              : allEvents.filter((e) => e.type === opt.id).length;

          return (
            <button
              key={opt.id}
              onClick={() => {
                setActiveFilter(opt.id);
                setIsExpanded(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all duration-150 cursor-pointer ${
                isActive
                  ? 'bg-primary text-on-primary shadow-xs ring-1 ring-primary/30'
                  : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface border border-outline-variant/50'
              }`}
            >
              {opt.icon}
              <span>{opt.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  isActive
                    ? 'bg-on-primary/20 text-on-primary'
                    : 'bg-surface-container text-on-surface-variant'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Event Items List */}
      {filteredEvents.length === 0 ? (
        <div className="p-8 text-center bg-surface-container-lowest rounded-xl border border-dashed border-outline-variant/60 space-y-2">
          <Radio className="w-8 h-8 text-on-surface-variant/40 mx-auto" />
          <h4 className="text-sm font-semibold text-on-surface">No Activity Events</h4>
          <p className="text-xs text-on-surface-variant max-w-sm mx-auto">
            {participants.length === 0 && (!initialEvents || initialEvents.length === 0)
              ? 'No participants configured for this tournament. Add participants and drafted rosters in the Admin panel to track Day Money, Drafted Leaders, and Eagles.'
              : activeFilter === 'all'
              ? 'No live events recorded yet for this tournament state. Check back as round play progresses.'
              : `No ${activeFilter.replace('_', ' ')} events found in the current tournament data.`}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
          {visibleEvents.map((evt) => {
            return (
              <div
                key={evt.id}
                className="group flex items-start justify-between gap-3 p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/60 transition-all duration-150 hover:border-outline hover:shadow-xs"
              >
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-bold text-on-surface leading-snug truncate">
                    {evt.title}
                  </h4>
                  <p className="text-xs text-on-surface-variant leading-relaxed line-clamp-2">
                    {evt.subtitle}
                  </p>
                </div>

                <span
                  className="shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded border border-outline-variant/60 bg-surface-container-high text-on-surface-variant"
                >
                  {evt.timestamp}
                </span>
              </div>
            );
          })}
          {filteredEvents.length > 3 && (
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="w-full py-2 text-center text-xs font-semibold text-primary hover:text-primary/80 transition-colors border-t border-outline-variant/40 mt-2 cursor-pointer"
            >
              {isExpanded ? 'Show Less' : `Show All (${filteredEvents.length})`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
