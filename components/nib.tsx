"use client";
import { motion, useReducedMotion } from "framer-motion";
import type { Mood } from "../lib/contracts";
const poses = {
  idle: { rotate: -2, y: 0 },
  thinking: { rotate: -8, y: -2 },
  smug: { rotate: 6, y: -3 },
  impressed: { rotate: -4, y: -7 },
  oops: { rotate: 9, y: 4 },
  celebrating: { rotate: -9, y: -14 },
};
export function Nib({ mood }: { mood: Mood }) {
  const reduced = useReducedMotion(),
    surprised = ["oops", "impressed"].includes(mood);
  return (
    <svg
      className="nib"
      viewBox="0 0 320 230"
      role="img"
      aria-label={"Nib looks " + mood}
    >
      <ellipse cx="154" cy="201" rx="75" ry="7" fill="#514438" opacity=".19" />
      <motion.g
        animate={reduced ? poses.idle : poses[mood]}
        transition={{ type: "spring", stiffness: 190, damping: 11 }}
      >
        <g
          stroke="#24211f"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d="m116 164-8 24-19 5q-8 8 23 4l14-19m49-15 8 22 15 4q14 11-14 9l-19-16"
            fill="#24211f"
          />
          <path d="M85 144q-23 15-34-8m136 13q21 9 34-12" fill="none" />
          <path d="m180 96 50-67 8 6-49 73z" fill="#dd4b31" />
          <path d="m230 29 10-11-2 17z" fill="#eac49c" />
          <path
            d="M82 151c-7-11 2-17 0-30-4-24 9-39 27-50 14-9 21-21 21-35 12 4 12 19 13 19 9-4 11-17 11-26 15 9 10 24 17 29 29 10 35 33 34 50 2 17 16 20 15 34-1 9-13 10-17 15-4 10 3 16-10 18-10 1-14-4-24 1-24 13-38 9-52 1-11-4-19 3-27-2-10-5-1-16-8-24Z"
            fill="#252322"
          />
          <path
            d="M92 110q0-23 24-38"
            stroke="#57534a"
            strokeWidth="3"
            fill="none"
          />
          <g fill="#fff8e9">
            <ellipse cx="128" cy="111" rx="23" ry={mood === "smug" ? 17 : 26} />
            <ellipse cx="176" cy="108" rx="22" ry="25" />
          </g>
          <g fill="#222">
            <ellipse
              cx={mood === "thinking" ? 123 : 134}
              cy="110"
              rx="5"
              ry="8"
            />
            <ellipse
              cx={mood === "thinking" ? 170 : 181}
              cy="106"
              rx="5"
              ry="8"
            />
          </g>
          <circle
            cx="177"
            cy="108"
            r="27"
            stroke="#d6ad63"
            strokeWidth="3"
            fill="none"
          />
          <path
            d="M202 115q23 53-6 46"
            stroke="#d6ad63"
            strokeWidth="2"
            fill="none"
          />
          {surprised ? (
            <ellipse cx="150" cy="148" rx="7" ry="8" fill="#fff8e9" />
          ) : (
            <path
              d={mood === "thinking" ? "m135 146 21-2" : "M130 141q20 18 35-5"}
              stroke="#fff8e9"
              fill="none"
              strokeWidth="3"
            />
          )}
        </g>
      </motion.g>
    </svg>
  );
}
