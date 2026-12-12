# WordWeave

WordWeave explores a simple text-transformation idea: represent selected terms as ordinary-looking phrases while preserving punctuation, whitespace, and letter casing.

It is an experimental, deterministic text codec that maps a fixed set of source terms to reserved four-word phrases. Someone using the same vocabulary can decode the result. It is not encryption: the vocabulary is public and the mapping is reversible.

## Why ordinary words?

WordWeave uses readable phrases rather than symbol substitutions, inserted characters, or custom delimiters. Each codeword is assembled from four position-specific word lists, giving the encoded representation a consistent structure while keeping it readable.

Because those phrases use ordinary language, the same phrase can occur naturally in unrelated text. The corpus scanner measures that ambiguity across technical documentation, literature, and conversations, and identifies the exact locations where a decoder would interpret ordinary text as encoded content.

## The mathematics behind four words

Each position in a reserved phrase draws from its own set of **64 carefully selected words**. With four positions, the number of distinct ordered combinations available is:

\[
64^4 = 16,777,216
\]

In an ideal model where every word at a position is equally likely, 64 choices provide 6 bits of information per position. Four positions therefore provide **24 bits of combinatorial capacity**.

Why four words instead of three? The comparison makes the trade-off clear:

| Phrase length | Available combinations | Ideal capacity |
| ------------- | ---------------------: | -------------: |
| 3 words       |         64^3 = 262,144 |        18 bits |
| **4 words**   |  **64^4 = 16,777,216** |    **24 bits** |

That fourth position expands the available phrase space by **64 times**. With 64 source terms mapped to 64 reserved phrases, a simplified uniform-choice model gives a reserved-phrase match rate of 64 / 64^3 (1 in 4,096) for three-word phrases, compared with 64 / 64^4 (1 in 262,144) for four-word phrases. In that model, four words provide 64 times more room around the same number of reserved phrases.

This is a comparison of the combinatorial design space. The actual vocabulary is selected with entropy and natural-language appearance in mind, and the corpus scanner gives us a practical way to test how those phrases behave in real text.

## Collision analysis

Carefully choosing the words is only part of the work; I also wanted to see how the reserved phrases behaved against real text. The repository includes a corpus scanner that checks documents independently, so a phrase cannot form across file boundaries.

The current checked-in corpus contains **136 documents and 1,598,295 tokens** across three collections:

- **Technical documentation:** 57 documents, 304,581 tokens.
- **Literature:** 4 documents, 334,147 tokens.
- **Conversations:** 75 documents, 959,567 tokens, including Ubuntu troubleshooting conversations and the daily-conversation CSV.

The current analysis detected **zero reserved-phrase collisions** across this corpus. That's a great result for the vocabulary I've built and the material I've tested.

```sh
pnpm install
pnpm check
pnpm analyze:collisions -- ./corpus --json ./reports/collisions.json
pnpm format:report
```

The JSON report can also be rendered as a compact terminal summary. By default, the formatter reads `reports/collisions.json`; pass another report path when needed:

```sh
pnpm format:report ./collision-report.json
pnpm format:report ./collision-report.json --top 10 --full-paths
```

## Library API

```ts
import { decode, encode, findCodewordCollisions } from "wordweave";

const encoded = encode("Fuck this, please.");
const original = decode(encoded);
const collisions = findCodewordCollisions("A naturally occurring reserved phrase");
```

`findCodewordCollisions` reports reserved phrases in ordinary text, with `start` and `end` offsets measured in JavaScript UTF-16 code units. A collision matters because `decode` interprets an exact reserved phrase as encoded content. Consequently, `decode(encode(text)) === text` is guaranteed only when the input contains no reserved codeword collision.

The vocabulary is versioned. Encoded data should carry or otherwise agree on `VOCABULARY_VERSION`; changing the mapping changes the protocol.

## Development

Requires Node.js 22 or newer and pnpm 12.

```sh
pnpm check
```

This runs formatting checks, ESLint, TypeScript, tests, and a production build.
