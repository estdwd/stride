# Stride Question Bank v2 — Validation Report

Original JAMB-style questions written/generated for Stride. **Not copied real past papers** and must not be described as such.

## Results

- Total questions: **8,800** (11 subjects x 10 years x 80; 110 subject-year groups)
- Difficulty in every group: **27 easy / 27 medium / 26 hard**
- Answer letters in every group: **20 a / 20 b / 20 c / 20 d**
- Globally unique stems: **8,800 / 8,800**
- Diagram questions (SVG data URI in image_url): **567**
- Questions using KaTeX $...$ in stem/options: **2,110**

| Subject | Easy | Medium | Hard | Diagrams | Sections |
|---|---:|---:|---:|---:|---:|
| English | 270 | 270 | 260 | 0 | 12 |
| Mathematics | 270 | 270 | 260 | 198 | 24 |
| Physics | 270 | 270 | 260 | 182 | 10 |
| Chemistry | 270 | 270 | 260 | 44 | 12 |
| Biology | 270 | 270 | 260 | 39 | 14 |
| Literature | 270 | 270 | 260 | 0 | 11 |
| Government | 270 | 270 | 260 | 18 | 7 |
| CRS / IRS | 270 | 270 | 260 | 0 | 2 |
| Economics | 270 | 270 | 260 | 25 | 11 |
| Accounting | 270 | 270 | 260 | 32 | 10 |
| Commerce | 270 | 270 | 260 | 29 | 13 |

English per year: 10 Comprehension (first), 10 Novel (year-pinned set text), 10 Cloze, then Lexis and Structure / Synonyms / Antonyms / Idioms / Stress and Pronunciation. Novel by year: 2016 The Last Days at Forcados High School; 2017 In Dependence; 2018 In Dependence; 2019 Sweet Sixteen; 2020 Sweet Sixteen; 2021 The Life Changer; 2022 The Life Changer; 2023 The Life Changer; 2024 The Life Changer; 2025 The Lekki Headmaster.

## Checks performed

- Exactly 110 subject-year groups x 80 = 8,800 rows
- Difficulty 27/27/26 and answer letters 20/20/20/20 in every group
- Globally unique question stems; 4 unique non-empty options per item
- Answer letter present (a-d); explanation present on every item
- KaTeX $...$ delimiters balanced in stems, options and explanations
- Every image_url is a decodable SVG data URI (app Test/Simulator accept `data:image/svg+xml;`)
- English order Comprehension -> Novel -> Cloze -> Lexis/Synonyms/Antonyms/Idioms/Stress in JSON, CSV and SQL; novel pinned to the correct year; comprehension/cloze stems include the passage
- CSV by year: 10 files x 880 rows; SQL: delete + 44 batched inserts of 200 = 8,800 tuples

## App compatibility

- Fields match qbank/Test/Simulator: subject, year, difficulty, section, question, option_a-d, answer, explanation, image_url.
- `type` ('mcq') is included; the SQL adds the column with `add column if not exists` first, since the live table may not have it. extraQuestions.js local items already carry type:'mcq' and need no change; they merge with the DB bank as before.
- Subject names match src/lib/subjects.js exactly, including 'CRS / IRS' and 'Literature'.
- Note: qbank caches by row count (weekly check). After running the SQL the count is still 8,800, so existing phones may keep the old cached bank until cache expiry/force refresh. Consider a cache-version bump in qbank.js when this bank goes live (not changed here, per instructions).

## Honest limits

- Built by expanding the previous generator pools (deduped) with a large new layer of authored tables, computed generators, original English passages/cloze and diagram items; roughly 58% of selected items are new in v2, the rest are retained v1 items with re-balanced difficulty/answer positions.
- Difficulty labels follow task type (recall = easy, application = medium, multi-step/inference/contrast = hard) but remain an editorial judgement, not measured from student responses.
- Template-generated items repeat concepts across years with different values/contexts/angles, as a finite syllabus requires; stems are nevertheless globally unique.
- Novel questions are consistent with the established facts of each set text used in v1; they should still get a human spot-check against the texts before go-live, as should a sample of English answers.
- SQL was generated and validated offline only; it has NOT been run against Supabase.

## Verdict

**PASS** — all checks above succeeded.
