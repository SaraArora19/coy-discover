"use client";

import Image from "next/image";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from "motion/react";
import { useImperativeHandle, type Ref } from "react";
import { PinIcon } from "@/components/icons";
import type { PublicProfile, SwipeAction } from "@/shared/api-types";

/** How far (px, after projecting release velocity) a drag must go to count. */
const SWIPE_THRESHOLD = 110;
const SPRING = { type: "spring", stiffness: 420, damping: 32 } as const;

export type SwipeCardHandle = {
  /** Animate the card off-screen in the swipe's direction. */
  fling(action: SwipeAction): Promise<void>;
  /** Animate the card back to the centre (after a failed save). */
  restore(): Promise<void>;
};

type Props = {
  profile: PublicProfile;
  /** The interactive top card (vs. the next card waiting underneath). */
  isTop: boolean;
  /** Whether a drag may start. False while a swipe is saving. */
  draggable: boolean;
  /** Show the next card (it fades in once the top card is on its way out). */
  revealed: boolean;
  /** Called when a drag passes the threshold. Return false to snap back. */
  onSwipe(action: SwipeAction): boolean;
  ref?: Ref<SwipeCardHandle>;
};

export function SwipeCard({ profile, isTop, draggable, revealed, onSwipe, ref }: Props) {
  const reduceMotion = useReducedMotion();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-320, 0, 320], [-16, 0, 16]);
  const likeOpacity = useTransform(x, [24, 110], [0, 1]);
  const passOpacity = useTransform(x, [-110, -24], [1, 0]);

  useImperativeHandle(
    ref,
    () => ({
      async fling(action) {
        const distance = (window.innerWidth + 400) * (action === "like" ? 1 : -1);
        await animate(x, distance, reduceMotion ? { duration: 0 } : { duration: 0.32, ease: [0.4, 0, 1, 1] });
      },
      async restore() {
        await animate(x, 0, reduceMotion ? { duration: 0 } : SPRING);
      },
    }),
    [x, reduceMotion],
  );

  function handleDragEnd(_: PointerEvent, info: PanInfo) {
    const projected = info.offset.x + info.velocity.x * 0.2;
    const action: SwipeAction | null =
      projected > SWIPE_THRESHOLD ? "like" : projected < -SWIPE_THRESHOLD ? "pass" : null;
    if (!action || !onSwipe(action)) void animate(x, 0, SPRING);
  }

  return (
    <motion.article
      aria-label={isTop ? `${profile.name}, ${profile.age}` : undefined}
      aria-hidden={isTop ? undefined : true}
      inert={!isTop}
      className="absolute inset-0 flex cursor-grab touch-pan-y select-none flex-col overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-black/5 active:cursor-grabbing"
      style={{ x, rotate, zIndex: isTop ? 2 : 1 }}
      drag={isTop && draggable ? "x" : false}
      dragMomentum={false}
      onDragEnd={handleDragEnd}
      initial={false}
      animate={isTop || revealed ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.95 }}
      transition={{ duration: reduceMotion ? 0 : 0.2 }}
    >
      {/* Placeholder photos are small, so: blurred backdrop plus a sharp portrait. */}
      {/* The photo area takes the leftover height, so on short screens it shrinks, not the text. */}
      <div className="relative flex min-h-28 flex-1 items-center justify-center overflow-hidden bg-rose-100">
        <Image
          src={profile.photoUrl}
          alt=""
          fill
          sizes="448px"
          draggable={false}
          className="pointer-events-none scale-125 object-cover opacity-70 blur-2xl"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/0 via-white/0 to-white/70" />
        <Image
          src={profile.photoUrl}
          alt={`Photo of ${profile.name}`}
          width={160}
          height={160}
          loading="eager"
          draggable={false}
          className="pointer-events-none relative aspect-square h-[75%] max-h-40 w-auto rounded-full object-cover shadow-lg ring-4 ring-white"
        />

        {/* Swipe feedback stamps, driven by the drag position. */}
        <motion.span
          aria-hidden
          style={{ opacity: likeOpacity }}
          className="absolute left-5 top-5 -rotate-12 rounded-lg border-4 border-emerald-500 bg-white/80 px-3 py-1 text-2xl font-extrabold tracking-wider text-emerald-600"
        >
          LIKE
        </motion.span>
        <motion.span
          aria-hidden
          style={{ opacity: passOpacity }}
          className="absolute right-5 top-5 rotate-12 rounded-lg border-4 border-rose-500 bg-white/80 px-3 py-1 text-2xl font-extrabold tracking-wider text-rose-600"
        >
          NOPE
        </motion.span>
      </div>

      <div className="flex shrink-0 flex-col gap-2 p-5">
        <h2 className="text-2xl font-semibold leading-tight">
          {profile.name}
          <span className="font-normal text-neutral-500">, {profile.age}</span>
        </h2>
        <p className="flex items-center gap-1.5 text-sm text-neutral-600">
          <PinIcon className="size-4 shrink-0" />
          {profile.location}
        </p>
        <p className="line-clamp-3 text-[15px] leading-snug text-neutral-800">{profile.bio}</p>
        <ul className="mt-1 flex flex-wrap gap-1.5" aria-label="Interests">
          {profile.interests.map((interest) => (
            <li key={interest} className="rounded-full bg-rose-50 px-3 py-1 text-xs font-medium text-rose-700">
              {interest}
            </li>
          ))}
        </ul>
      </div>
    </motion.article>
  );
}
