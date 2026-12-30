# Quran Text, Words, and Topic Links

## Canonical text source

The Quran text importer downloads the Uthmani text and structural surah metadata directly from the Tanzil Project:

- Text: https://tanzil.net/pub/download/
- Metadata: https://tanzil.net/res/text/metadata/quran-data.xml
- License: Creative Commons Attribution 3.0, subject to Tanzil's terms.

The importer preserves the downloaded ayah text verbatim in `quran_ayahs.text_uthmani`. It stores the original copyright notice in `quran_sources.attribution_notice` and records a SHA-256 digest of the downloaded text. The source and its attribution must remain visible in products using this text. Do not normalize, rewrite, or silently alter the canonical text.

## SQLite model

- `quran_sources`: source identity, license, copyright notice, version, import timestamp, and source checksum.
- `quran_surahs`: the 114 surahs, Arabic and English names, transliteration, revelation type/order, and ayah count.
- `quran_ayahs`: all numbered ayahs, with canonical Uthmani text and continuous Mushaf order.
- `quran_words`: ordered surface tokens extracted by whitespace boundaries from each canonical ayah. `text_uthmani` preserves each exact token; `search_text` is a separate derived search key.
- `topic_ayahs`: normalized many-to-many links between existing topic IDs and Quran ayahs. The original `source_reference` can retain the imported `surah:ayah` reference.

The word table represents **surface tokens**, not morphological segmentation. Prefixes and attached clitics remain as they appear in the source token. Morphological segments, lemmas, roots, part-of-speech, and syntactic dependencies belong in a separate annotation layer with its own source and license.

## Quranic sequence and pattern analysis

Every ayah has a canonical global order. Every surface token has a stable position within its ayah. This makes it possible to analyze, without changing the Quran text:

- word and phrase frequencies;
- adjacent word pairs and repeated n-grams;
- recurrence across surahs and ayahs;
- lexical co-occurrence and distribution;
- topic-to-ayah coverage and sequence;
- structural comparisons using surah order and revelation metadata.

These are computational observations over the text, not automatic claims about tafsir, miraculous numerical patterns, or definitive interpretation. Any linguistic or interpretive conclusion must be supported by an explicit method and reviewed sources.

## Import

Run:

```bash
pnpm db:migrate
pnpm quran:import
```

The importer downloads from Tanzil, checks for 114 surahs and 6,236 numbered ayahs, validates the order and each surah's ayah count, then writes surahs, ayahs, and word tokens in one SQLite transaction. It is safe to run again: surah and ayah rows are upserted and the derived word-token rows are rebuilt.

The import requires outbound network access to Tanzil. The repository does not redistribute a modified Quran text file.

## API and display

- `GET /api/quran/surahs`
- `GET /api/quran/ayahs/:surah/:ayah` — returns the full Uthmani ayah and ordered words.
- `GET /api/quran/search?q=...` — searches derived word keys and returns full ayah text.
- `GET /api/quran/topics/:topicId/ayahs` — returns actual verse text for a topic's linked ayahs.

The Quran reader route `/quran/:surah/:ayah` displays the complete verse, and `/topics/:id` displays linked ayahs rather than only numeric references.

## Linguistic annotation source

The Quranic Arabic Corpus provides morphological, syntactic, and semantic annotations, but its download is distributed under the GNU license and has separate attribution and no-modification terms. It is not silently mixed into the Tanzil text tables. A future morphology integration must preserve source provenance and license boundaries.
