"use client";

import Image from "next/image";
import { PinIcon } from "@/components/icons";
import type { MatchItem } from "@/shared/api-types";

export type MatchesState = {
  status: "idle" | "loading" | "ready" | "error";
  items: MatchItem[];
};

type Props = { state: MatchesState; onRetry(): void; onKeepSwiping(): void };

/** Mutual matches only: everything here came from GET /api/matches. */
export function MatchesView({ state, onRetry, onKeepSwiping }: Props) {
  if ((state.status === "loading" || state.status === "idle") && state.items.length === 0) {
    return (
      <ul role="status" aria-label="Loading matches" className="space-y-3 p-4">
        {[0, 1, 2].map((i) => (
          <li key={i} className="flex animate-pulse items-center gap-3">
            <div className="size-14 rounded-full bg-neutral-200" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/3 rounded bg-neutral-200" />
              <div className="h-3 w-1/2 rounded bg-neutral-200" />
            </div>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="p-4">
      {state.status === "error" && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
          <span>Couldn&apos;t load your matches.</span>
          <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-2">
            Try again
          </button>
        </div>
      )}

      {state.status !== "error" && state.items.length === 0 && (
        <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <h2 className="text-xl font-semibold">No matches yet</h2>
          <p className="text-neutral-600">When you and someone both like each other, they&apos;ll show up here.</p>
          <button
            type="button"
            onClick={onKeepSwiping}
            className="mt-2 rounded-full bg-rose-500 px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-rose-600 active:scale-[0.98]"
          >
            Keep swiping
          </button>
        </div>
      )}

      {state.items.length > 0 && (
        <ul className="divide-y divide-neutral-100">
          {state.items.map(({ profile }) => (
            <li key={profile.id} className="flex items-center gap-3 py-3">
              <Image
                src={profile.photoUrl}
                alt=""
                width={56}
                height={56}
                className="size-14 rounded-full object-cover ring-2 ring-rose-100"
              />
              <div className="min-w-0">
                <p className="font-semibold">
                  {profile.name}
                  <span className="font-normal text-neutral-500">, {profile.age}</span>
                </p>
                <p className="flex items-center gap-1 truncate text-sm text-neutral-600">
                  <PinIcon className="size-3.5 shrink-0" />
                  {profile.location}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
