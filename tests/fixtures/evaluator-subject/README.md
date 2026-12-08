# Evaluator subject regression baseline

`subjects-d876351.json.gz` holds the canonicalized EvaluationSubject of every adapter fixture listing and two manual entries, recorded at the accepted evaluator baseline `d87635111a6340490af8bbd18cfacf3cfe3c4ab0` by running `tests/integration/evaluator-subject-regression.test.ts` there with `RECORD_EVALUATOR_SUBJECTS=<file>` (December 8, 2026). The test requires byte-identical subjects (identifiers and database timestamps canonicalized). Never regenerate it to make a change pass: a differing subject means the frozen evaluator's input changed.
