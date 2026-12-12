import { describe, expect, it } from "vitest";
import { buildAnswerIndex, createMatcher, findMentionedAnswers, lookupAnswer, recordAnswers } from "@/domain/matching";

describe("recordAnswers", () => {
  it("adds each new key once, in discovery order, without changing previous finds", () => {
    const found = new Set(["nation"]);
    const next = recordAnswers(found, ["bastille", "nation", "bastille", "lyon"]);
    expect([...next!.found]).toEqual(["nation", "bastille", "lyon"]);
    expect(next!.lastFound).toEqual(["bastille", "lyon"]);
    expect([...found]).toEqual(["nation"]);
  });

  it("reports no change for a prefix or repeated answer", () => {
    const found = new Set(["nation"]);
    expect(recordAnswers(found, [])).toBeNull();
    expect(recordAnswers(found, ["nation"])).toBeNull();
  });
});

describe("createMatcher", () => {
  const answers = [
    { key: "etoile", names: ["Charles de Gaulle - Étoile"] },
    { key: "invalides", names: ["Invalides"] },
    { key: "lyon", names: ["Gare de Lyon"] },
  ];

  it("uses whole input for typing, written names for paste and sounds for speech", () => {
    const matcher = createMatcher(answers, false);
    expect(matcher.typed("étoile")).toEqual(["etoile"]);
    expect(matcher.typed("étoile et Lyon")).toEqual([]);
    expect(matcher.pasted("étoile et Lyon et invalide")).toEqual(["etoile", "lyon"]);
    expect(matcher.spoken("étoile et Lyon et invalide")).toEqual(["etoile", "lyon", "invalides"]);
    expect(matcher.typed("invalide")).toEqual([]);
  });

  it("keeps all three channels in hardcore and deduplicates growing transcripts in order", () => {
    const matcher = createMatcher(answers, true);
    expect(matcher.typed("Charles de Gaulle Etoile")).toEqual([]);
    expect(matcher.pasted("Charles de Gaulle Étoile et Lyon")).toEqual(["etoile"]);
    expect(matcher.spoken("Étoile et Lyon")).toEqual([]);
    expect(matcher.spoken("Gare de Lyon et Charles de Gaulle Etoile et gare de Lyon")).toEqual(["lyon", "etoile"]);
  });
});

const index = buildAnswerIndex(
  [
    "Saint-Paul (Le Marais)",
    "Saint-Lazare",
    "Charles de Gaulle - Étoile",
    "Bobigny - Pablo Picasso",
    "Bobigny - Pantin - Raymond Queneau",
    "Porte Maillot",
    "Neuilly - Porte Maillot",
    "Gare de Lyon",
  ].map((name) => ({ key: name, names: [name] })),
);

describe("lookupAnswer", () => {
  it("matches a full name regardless of case, accents and punctuation", () => {
    expect(lookupAnswer(index, "charles de gaulle etoile")).toEqual(["Charles de Gaulle - Étoile"]);
  });

  it("does not match a mere prefix", () => {
    expect(lookupAnswer(index, "sai")).toEqual([]);
    expect(lookupAnswer(index, "Saint")).toEqual([]);
  });

  it("accepts a name without its parenthesised complement", () => {
    expect(lookupAnswer(index, "Saint-Paul")).toEqual(["Saint-Paul (Le Marais)"]);
  });

  it("accepts one part of a dashed name when no other station shares it", () => {
    expect(lookupAnswer(index, "Étoile")).toEqual(["Charles de Gaulle - Étoile"]);
    expect(lookupAnswer(index, "Pablo Picasso")).toEqual(["Bobigny - Pablo Picasso"]);
  });

  it("rejects a part shared by several stations", () => {
    expect(lookupAnswer(index, "Bobigny")).toEqual([]);
  });

  it("prefers an exact full name over another station's part", () => {
    expect(lookupAnswer(index, "Porte Maillot")).toEqual(["Porte Maillot"]);
  });

  it("keeps ignoring a leading 'Gare de'", () => {
    expect(lookupAnswer(index, "Lyon")).toEqual(["Gare de Lyon"]);
  });

  it("matches any declared name of an answer", () => {
    const aliased = buildAnswerIndex([{ key: "Saint-Lazare", names: ["Saint-Lazare", "Haussmann Saint-Lazare"] }]);
    expect(lookupAnswer(aliased, "Haussmann Saint-Lazare")).toEqual(["Saint-Lazare"]);
  });

  it("returns nothing for blank input", () => {
    expect(lookupAnswer(index, "  ")).toEqual([]);
  });
});

describe("findMentionedAnswers", () => {
  it("finds every station named in a sentence", () => {
    expect(findMentionedAnswers(index, "Saint-Lazare euh Saint-Paul et gare de Lyon")).toEqual([
      "Saint-Lazare",
      "Saint-Paul (Le Marais)",
      "Gare de Lyon",
    ]);
  });

  it("prefers the longest name", () => {
    expect(findMentionedAnswers(index, "neuilly porte maillot")).toEqual(["Neuilly - Porte Maillot"]);
  });

  it("matches whole words only", () => {
    expect(findMentionedAnswers(index, "saintlazareville lyonnais")).toEqual([]);
  });

  it("returns nothing for silence", () => {
    expect(findMentionedAnswers(index, "")).toEqual([]);
  });
});

describe("hardcore index", () => {
  const hardcore = buildAnswerIndex(
    ["Charles de Gaulle - Étoile", "Saint-Paul (Le Marais)", "Gare de Lyon"].map((name) => ({ key: name, names: [name] })),
    { hardcore: true },
  );

  it("accepts the exact name, whatever the case, spaces and punctuation", () => {
    expect(lookupAnswer(hardcore, "charles de gaulle étoile")).toEqual(["Charles de Gaulle - Étoile"]);
    expect(lookupAnswer(hardcore, "SAINT PAUL LE MARAIS")).toEqual(["Saint-Paul (Le Marais)"]);
  });

  it("requires accents, every word and the 'Gare de' prefix", () => {
    expect(lookupAnswer(hardcore, "charles de gaulle etoile")).toEqual([]);
    expect(lookupAnswer(hardcore, "Étoile")).toEqual([]);
    expect(lookupAnswer(hardcore, "Saint-Paul")).toEqual([]);
    expect(lookupAnswer(hardcore, "Lyon")).toEqual([]);
    expect(lookupAnswer(hardcore, "gare de lyon")).toEqual(["Gare de Lyon"]);
  });

  it("still finds several exact names in a spoken sentence", () => {
    expect(findMentionedAnswers(hardcore, "gare de Lyon puis Saint-Paul le Marais")).toEqual([
      "Gare de Lyon",
      "Saint-Paul (Le Marais)",
    ]);
  });
});

describe("spoken index", () => {
  const names = ["Charles de Gaulle - Étoile", "Saint-Paul (Le Marais)", "Gare de Lyon"];
  const answers = names.map((name) => ({ key: name, names: [name] }));
  const spokenHardcore = buildAnswerIndex(answers, { hardcore: true, spoken: true });

  it("forgives accents in hardcore, since speech recognition picks the spelling", () => {
    expect(lookupAnswer(spokenHardcore, "charles de gaulle etoile")).toEqual(["Charles de Gaulle - Étoile"]);
    expect(findMentionedAnswers(spokenHardcore, "alors Charles de Gaulle Etoile")).toEqual(["Charles de Gaulle - Étoile"]);
  });

  it("still requires every word and the 'Gare de' prefix in hardcore", () => {
    expect(lookupAnswer(spokenHardcore, "Étoile")).toEqual([]);
    expect(lookupAnswer(spokenHardcore, "Saint-Paul")).toEqual([]);
    expect(lookupAnswer(spokenHardcore, "Lyon")).toEqual([]);
    expect(lookupAnswer(spokenHardcore, "gare de lyon")).toEqual(["Gare de Lyon"]);
  });

  it("changes nothing outside hardcore", () => {
    expect(lookupAnswer(buildAnswerIndex(answers, { spoken: true }), "Étoile")).toEqual(["Charles de Gaulle - Étoile"]);
  });
});

describe("spoken index: names that sound close", () => {
  const names = ["Invalides", "Pernety", "Corvisart", "Nation", "Nationale", "Bobigny - Pablo Picasso", "Bobigny - Pantin - Raymond Queneau"];
  const answers = names.map((name) => ({ key: name, names: [name] }));
  const spoken = buildAnswerIndex(answers, { spoken: true });

  it("accepts a name spelled as it sounds", () => {
    expect(findMentionedAnswers(spoken, "alors les invalide et pernetti")).toEqual(["Invalides", "Pernety"]);
    expect(findMentionedAnswers(spoken, "Pablo Picaso")).toEqual(["Bobigny - Pablo Picasso"]);
  });

  it("accepts the one name a slightly misheard word is close to", () => {
    expect(findMentionedAnswers(spoken, "euh corbisart")).toEqual(["Corvisart"]);
  });

  it("keeps close names apart and ignores unrelated words", () => {
    expect(findMentionedAnswers(spoken, "Nation")).toEqual(["Nation"]);
    expect(findMentionedAnswers(spoken, "nationale")).toEqual(["Nationale"]);
    expect(findMentionedAnswers(spoken, "je crois que c'est le corbeau")).toEqual([]);
  });

  it("refuses a guess equally close to two names", () => {
    const twins = buildAnswerIndex(["Mabillon", "Mabilloux"].map((name) => ({ key: name, names: [name] })), { spoken: true });
    expect(findMentionedAnswers(twins, "mabillo")).toEqual([]);
  });

  it("is for speech only: typing still needs the name", () => {
    expect(lookupAnswer(buildAnswerIndex(answers), "invalide")).toEqual([]);
  });

  it("wants every word, in order, in hardcore", () => {
    const levallois = [{ key: "levallois", names: ["Pont de Levallois - Bécon"] }];
    const hardcore = buildAnswerIndex(levallois, { hardcore: true, spoken: true });
    expect(findMentionedAnswers(hardcore, "Bécon")).toEqual([]);
    expect(findMentionedAnswers(hardcore, "Levallois Bécon")).toEqual([]);
    expect(findMentionedAnswers(hardcore, "Bécon Pont de Levallois")).toEqual([]);
    expect(findMentionedAnswers(hardcore, "alors pont de levalois becon")).toEqual(["levallois"]);
  });

  it("still wants the full name in hardcore", () => {
    const hardcore = buildAnswerIndex(answers, { hardcore: true, spoken: true });
    expect(findMentionedAnswers(hardcore, "les invalide et corbisart")).toEqual(["Invalides", "Corvisart"]);
    expect(findMentionedAnswers(hardcore, "Pablo Picaso")).toEqual([]);
    expect(findMentionedAnswers(hardcore, "bobigny pablo picaso")).toEqual(["Bobigny - Pablo Picasso"]);
  });
});
