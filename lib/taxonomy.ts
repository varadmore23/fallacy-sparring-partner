// ID, definition, then the exclusion used by both the critic and the glossary.
export const taxonomy = [
  [
    "ad-hominem",
    "Dismisses a claim by attacking the speaker.",
    "Credibility directly bears on testimony.",
  ],
  [
    "straw-man",
    "Refutes a distorted version of the stated position.",
    "The paraphrase preserves the claim.",
  ],
  [
    "false-dichotomy",
    "Treats two choices as exhaustive despite other options.",
    "The alternatives are exhaustive by definition.",
  ],
  [
    "slippery-slope",
    "Asserts an inevitable chain without connecting its steps.",
    "The intermediate mechanisms are explained.",
  ],
  [
    "appeal-to-authority",
    "Treats irrelevant or unqualified authority as decisive.",
    "Relevant expertise is cited provisionally.",
  ],
  [
    "appeal-to-emotion",
    "Uses an emotional response as proof.",
    "Feelings illustrate values or consequences.",
  ],
  [
    "bandwagon",
    "Uses popularity as proof of truth or merit.",
    "The claim concerns popularity itself.",
  ],
  [
    "hasty-generalization",
    "Draws a broad conclusion from an inadequate sample.",
    "The claim is limited to the observations.",
  ],
  [
    "post-hoc",
    "Infers causation solely from temporal order.",
    "The speaker describes timing or proposes a hypothesis.",
  ],
  [
    "circular-reasoning",
    "Assumes the conclusion in its supporting premise.",
    "An independent reason supports the claim.",
  ],
  [
    "red-herring",
    "Diverts to an irrelevant issue to evade the argument.",
    "The connection is relevant or explicitly requested.",
  ],
  [
    "tu-quoque",
    "Rejects a claim solely because the speaker acts inconsistently.",
    "Consistency is the issue under discussion.",
  ],
  [
    "appeal-to-nature",
    "Infers goodness or safety solely from natural origin.",
    "A specific property explains the outcome.",
  ],
  [
    "no-true-scotsman",
    "Redefines group membership ad hoc to dismiss a counterexample.",
    "An established membership criterion applies.",
  ],
  [
    "false-equivalence",
    "Treats materially different things as equivalent for the conclusion.",
    "The comparison is limited to a relevant similarity.",
  ],
  [
    "moving-goalposts",
    "Changes an agreed standard after it has been met.",
    "New evidence legitimately changes the standard.",
  ],
  [
    "burden-of-proof-shift",
    "Demands disproof as sole support for one's own claim.",
    "The speaker asks for evidence of another's claim.",
  ],
  [
    "loaded-question",
    "Embeds a contested premise in a question that presupposes it.",
    "The premise is established or queried explicitly.",
  ],
] as const;
