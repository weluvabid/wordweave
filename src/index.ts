export {
  aggregateCorpusAnalyses,
  analyzeCorpus,
  analyzeCorpusCollection,
} from "./collision-analysis.js";
export type {
  CorpusAnalysis,
  CorpusCollectionAnalysis,
  CorpusDocument,
  SourceCollisionCount,
} from "./collision-analysis.js";
export { decode, encode, findCodewordCollisions } from "./codec.js";
export type { CodewordCollision } from "./codec.js";
export {
  CODEWORD_COUNT,
  CODEWORD_SPACE_BITS,
  CODEWORD_SPACE_SIZE,
  CODEWORD_WORD_COUNT,
  REPLACEMENT_WORDS,
  REPLACEMENT_WORDS_PER_POSITION,
  UNIFORM_CODEWORD_COLLISION_PROBABILITY,
  VOCABULARY,
  VOCABULARY_VERSION,
} from "./vocabulary.js";
export type { WordMapping } from "./vocabulary.js";
