# Quran Text, Words, and Topic Links

## Imported source files

The initial dataset supplied for this project consists of two JSON files:

- uthmani.json: 6,236 full ayah records, keyed by surah:ayah, with the complete Uthmani text.
- uthmani(1).json: 83,668 ordered word-level records, keyed by surah:ayah:word.

The word-level file includes one Arabic-Indic ayah-number marker per verse. The importer validates and excludes those 6,236 markers from quran_words, leaving **77,432 word tokens**. It retains the source word IDs, original locations, word order, and exact token strings.

The supplied verse and word JSON files do not embed their upstream license or attribution. The database records that provenance as unspecified; do not redistribute those source texts until their upstream rights and attribution are verified. The files are user-provided import inputs, not copied into this public repository.

## Surah metadata

The 114-row data/quran/surahs.json file is derived from Tanzil's structural metadata:

- Source: https://tanzil.net/res/text/metadata/quran-data.xml
- License: Creative Commons Attribution 3.0
- Attribution: Tanzil.net.

This metadata supplies Arabic and English surah names, transliteration, revelation type/order, and expected ayah counts.

## SQLite model

- quran_sources: per-file source identity, license status, attribution notice, checksum, and import timestamp.
- quran_surahs: 114 surahs and structural metadata.
- quran_ayahs: 6,236 full Uthmani ayahs in Mushaf order. text_uthmani is stored exactly as provided by the verse JSON.
- quran_words: 77,432 source word tokens, with source ID, source location, word position, exact token text, and a separate normalized search key.
- topic_ayahs: normalized many-to-many links between existing topic IDs and ayahs. The original source_reference can retain the imported surah:ayah reference.
- quran_word_ngrams and quran_word_ngram_occurrences: repeated contiguous sequences of two to five word tokens, with occurrence counts and exact ayah/word positions. Sequences never cross an ayah boundary.
- legacy_topic_records: the complete original topic row as JSON, preserving legacy columns such as parent IDs, related topics, and original ayah reference strings during migration.

**Important:** the verse JSON and word JSON are independent source representations. Their orthographic details are not byte-for-byte identical in every verse. Never rebuild or overwrite the canonical verse text by joining word tokens. Display the full verse from quran_ayahs.text_uthmani; use quran_words for word-level navigation, indexing, and analysis.

The word records are surface tokens, not morphological segmentation. Prefixes and attached clitics remain as supplied. Morphological segments, lemmas, roots, part-of-speech, and syntactic dependencies belong in a separate annotation layer with its own source and license.

## Quranic sequence and pattern analysis

Every ayah has a canonical global order. Every word token has a stable source ID and position within its ayah. The importer builds repeated n-gram indexes (sizes 2–5) from the ordered word records using the conservative pattern_text key, not the broader search key. This avoids merging words solely because of hamza, ta marbuta, or alif maqsurah normalization. This supports reproducible analysis of:

- word and phrase frequencies;
- adjacent word pairs and repeated n-grams;
- lexical recurrence across surahs and ayahs;
- surah-level distribution of word and phrase occurrences;
- opening and ending patterns;
- topic-to-ayah coverage and sequence;
- comparisons using surah order and revelation metadata.

These are computational observations over the stored text, not automatic claims about tafsir, miraculous numerical patterns, or definitive interpretation. Any linguistic or interpretive conclusion must state its method and supporting sources.

## Import

Copy the two supplied JSON files into a local folder (for example data/import/), then run:

    pnpm db:migrate
    pnpm quran:import -- data/import/uthmani.json "data/import/uthmani(1).json"
    pnpm quran:verify

The importer checks all 114 surahs and 6,236 ayahs against the metadata, validates verse order and word references, verifies exactly one matching ayah-number marker per verse, then inserts the surahs, full ayahs, 77,432 word tokens, and repeated 2–5-word sequence indexes in one SQLite transaction. It is idempotent and preserves topic links. The verification command checks row counts, marker exclusion, ayah counts, pattern counts, and foreign-key integrity. The uploaded source files are not committed to Git.

An alternate direct Tanzil text importer is available as pnpm quran:import-tanzil; it derives surface tokens by whitespace and should not be mixed with the supplied word-level dataset unless that source choice is intentional.

## API and display

- GET /api/quran/surahs
- GET /api/quran/ayahs/:surah/:ayah — returns full ayah text and ordered word tokens.
- GET /api/quran/search?q=... — searches derived word keys and returns full ayah text.
- GET /api/quran/frequency?word=... — returns normalized word frequency and surah distribution.
- GET /api/quran/patterns?size=2..5 — lists repeated contiguous word sequences.
- GET /api/quran/patterns/analyze?phrase=... — finds exact 2–6 word sequences, their surah distribution, and ayah locations.
- GET /api/quran/topics/:topicId/ayahs — returns actual verse text for a topic's linked ayahs.

The Quran reader route /quran/:surah/:ayah displays the complete verse. The topic route /topics/:id displays full linked ayahs instead of numeric references only.

To migrate the original topics.db, run topics:import-legacy with its path, then run topics:link-ayahs with the same source path after the Quran JSON import. The original topic IDs are preserved, and the complete source row is retained in legacy_topic_records.

## Linguistic annotation source

The Quranic Arabic Corpus provides morphological, syntactic, and semantic annotations, but its download has separate GNU license and attribution terms. It is not silently mixed into the supplied text tables. A future morphology integration must preserve its provenance and license boundaries.


## Unified import workflow

The repository includes a single import command for the original topics database and the Quran corpus:

    pnpm topics:quran:import -- /path/to/topics.db data/import/uthmani.json "data/import/uthmani(1).json"

The pipeline applies SQLite migrations, preserves the original topic IDs and complete source rows, imports 6,236 canonical ayahs and 77,432 word tokens, builds repeated 2–5 word sequences, links valid topic references, and runs database verification. Set SQLITE_DATABASE_PATH to choose the destination SQLite database.

Each word stores two derived keys. search_text is optimized for retrieval and may normalize common orthographic variants. pattern_text removes diacritics and tatweel only, preserving hamza, ta marbuta, and alif maqsurah distinctions for sequence analysis. Neither key replaces the exact source token or canonical ayah text.


## Source separation and validated legacy references

The uploaded ayah-text and word-token JSON files are treated as separate source records. The full ayah display always uses the original ayah text field; the verse is never reconstructed by joining word tokens, because the two files can differ in Uthmani diacritic placement while representing the same words. Each record retains its own source ID and import provenance.

Validation of the supplied files found 114 surahs, 6,236 ayahs, 83,668 word-source records, 6,236 terminal ayah-number markers, and 77,432 actual word tokens. All word locations resolve to a known ayah, all marker values match their ayah numbers, and word positions are continuous within each ayah.

The supplied legacy topics database contains 2,512 topics and 30,687 topic-to-ayah references across 5,804 distinct ayahs. All 30,687 references resolve to ayahs in the supplied Quran text, with no duplicate topic/ayah pairs or invalid reference strings. These are source-file validation counts; the live application database is populated only after the import pipeline is run.

## Statistical corpus analytics

The Arabic dashboard is available at `/quran/analytics`, with a JSON endpoint at `GET /api/quran/analytics?limit=30` (limit: 1–100).

The analytics are derived from the imported SQLite records without adding annotation tables:

- Corpus overview: surah, ayah, and word counts; distinct conservative word-form keys; topic-to-ayah links; linked topics; and indexed repeated patterns.
- Frequent surface forms: grouped by `pattern_text`, with a representative original Uthmani token, occurrence count, and number of surahs containing the form.
- Surah profiles: actual first and last ayah text, first and last indexed word, stored revelation type/order, and imported ayah/word counts.

The representative token is only an example of a group, not a canonical lemma. Grouping by `pattern_text` removes diacritics and tatweel while preserving the orthographic distinctions documented above. These reports do not infer roots, lemmas, morphology, syntax, thematic meaning, or tafsir. The stored revelation order is surfaced as source metadata and should not be treated as a claim about chronology beyond that metadata's provenance.

## Cross-surah lexical similarity

The analytics service also ranks surah pairs by overlap between their distinct `pattern_text` keys. For each pair:

- A form is counted once per surah, regardless of how often it occurs there.
- `sharedForms` is the intersection size.
- `unionForms` is the union size.
- `jaccardSimilarity` is `sharedForms / unionForms`.
- Only pairs sharing at least two distinct forms are returned; the dashboard shows the top 30 pairs.

The result includes up to 12 alphabetically selected shared normalized keys per pair so the score is inspectable without returning an unbounded evidence payload. These keys are orthographic matching keys, not lemmas or roots. This baseline is intentionally descriptive: common function words can influence overlap, and no semantic, thematic, or causal relationship is inferred. A future weighted comparison should be separately specified and evaluated rather than silently changing this metric.


## Topic distribution and relationship analytics

The Quran analytics dashboard also reports topic-to-surah coverage and overlap between topics using the existing `topic_ayahs` records; no inferred topic links are written back to the database.

- Topic coverage groups recorded links by topic and surah and reports the number of linked ayahs. The dashboard prioritizes the 30 topics with the most recorded links (the API accepts a limit from 1 to 100).
- A link is classified as **imported** when `topic_ayahs.source_reference` is present, and **curated** when that field is null. These classes are reported separately and are never silently merged.
- Topic overlap compares two topics' ayah sets within the same link-source class. It reports the intersection size, union size, and Jaccard coefficient (`sharedAyahCount / unionAyahCount`). Pairs with at least one shared ayah are included.
- Each overlap result includes up to three shared ayahs, displaying the canonical full text from `quran_ayahs.text_uthmani`, the surah/ayah location, and the stored source reference when present.
- The JSON endpoint is `GET /api/quran/relationships?limit=30`; the limit must be an integer from 1 to 100.

These are relationships between recorded topic-to-ayah assignments, not automatic semantic relationships between topic labels. Lexical similarity, co-occurrence, or shared references must not be presented as proof of equivalence, synonymy, causation, or tafsir. Imported source references remain provenance evidence; manually curated links are explicitly distinguished.
