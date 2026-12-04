"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { HeartIcon } from "@/components/icons";
import type { PublicProfile } from "@/shared/api-types";

type Props = {
  profile: PublicProfile;
  onClose(): void;
  onShowMatches(): void;
};

/** "It's a match!" Shown only when a swipe response said matched. */
export function MatchDialog({ profile, onClose, onShowMatches }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal(); // modal: traps focus, Esc to close
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="match-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(22rem,calc(100%-2rem))] bg-transparent p-0 backdrop:bg-black/60"
    >
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, scale: 0.85, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 24 }}
        className="flex flex-col items-center gap-4 rounded-3xl bg-gradient-to-b from-rose-500 to-pink-600 px-6 pb-6 pt-8 text-center text-white shadow-2xl"
      >
        <motion.div
          initial={reduceMotion ? false : { scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.15, type: "spring", stiffness: 400, damping: 14 }}
        >
          <HeartIcon className="size-10 fill-white stroke-white" />
        </motion.div>
        <h2 id="match-title" className="text-3xl font-extrabold tracking-tight">
          It&apos;s a match!
        </h2>
        <Image
          src={profile.photoUrl}
          alt=""
          width={112}
          height={112}
          className="size-28 rounded-full object-cover ring-4 ring-white/90"
        />
        <p className="text-base text-white/90">You and {profile.name} liked each other.</p>
        <div className="mt-2 flex w-full flex-col gap-2">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="rounded-full bg-white py-3 font-semibold text-rose-600 transition active:scale-[0.98]"
          >
            Keep swiping
          </button>
          <button
            type="button"
            onClick={onShowMatches}
            className="rounded-full py-3 font-semibold text-white ring-2 ring-white/70 transition active:scale-[0.98]"
          >
            See matches
          </button>
        </div>
      </motion.div>
    </dialog>
  );
}
