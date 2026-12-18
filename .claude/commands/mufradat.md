# Generate Mufradat entries

Generate Quranic root entries for the **Mufradat** dictionary, written in Indonesian from an **ishtiqaq** perspective: each root opens with its core meaning (*al-asl*), and every derived word says how it grows out of that meaning. Output goes to `src/data/mufradat/{NN}.json`, one file per first root letter, and powers the `/mufradat` pages and the "Root meaning" link in the Surah Breakdown word card.

## Usage
```
/mufradat <root> [<root> …]
/mufradat qs <passage-id>
```
- Roots are written as spaced letters, the same format the breakdown words use: `ض ر ب`, `أ ص ل`, `ق ر ر`.
- `qs <passage-id>` (e.g. `qs 14_24-27`) takes every distinct `root` in that breakdown file that has no entry yet.
- Do about 10–15 roots per run. Skip roots that already have an entry unless the user asks to redo them.

## Sources & fidelity

- The **asl** follows Ibn Faris, *Maqayis al-Lughah*, the classic book of core root meanings. Add Ar-Raghib al-Isfahani, *Al-Mufradat*, for how the meaning is used in the Quran. When Raghib unites what Ibn Faris splits into two asal (as with `ك ل م` and `ق ر ر`), say so in the `explanation`. When Ibn Faris lists separate asal that really are unrelated (as with `أ ص ل`), say that too rather than forcing a link.
- Read both entries before writing anything:
  ```
  node scripts/mufradat-source.js "ض ر ب" "ق ر ر"
  ```
  It downloads the OpenITI texts once into `.cache/openiti/` and prints every matching entry with its line number. OpenITI's `###` headings in Al-Mufradat are sometimes misplaced at a page break, so the script also prints the entry that starts at a standalone headword line; read both and use the one that actually discusses the root. If nothing prints, grep `.cache/openiti/mufradat.txt` or `maqayis.txt`.
- `quotes[].arabic` must be **verbatim** from that text: usually the opening sentence of each entry. Drop the OpenITI markup (`PageV01P123`, `ms123`, `~~`, `#`). If a misplaced heading splits a word, join the two halves. Do not add harakat.
- Everything else (asl, explanation, branch, meanings, translations) is our own Indonesian, written for this app. Never copy a published Indonesian translation of either book.
- Derivatives are words that occur in the Quran. Choose up to 6 that show the branching best: the basic verb, its main nouns, and any form whose meaning has moved furthest from the asl.
- Each example is a short **verbatim slice** of the ayah, just the phrase around the word. Fetch the ayah with the Kemenag translation first:
  ```
  https://api.alquran.cloud/v1/ayah/<surah>:<ayah>/editions/quran-uthmani,id.indonesian
  ```
  Copy the slice from `data[0].text`. For ayah 1 of any surah except 1 and 9, the API prepends the Bismillah; never start a slice inside it. Write the slice's `translation` yourself, based on the Kemenag translation, covering just that slice.
- Transliteration follows the breakdown style: `dhoroba`, `thoyyib`, `qoroor`, `tsaabit`, `syajaroh`, with doubled vowels for long ones.

## Data shape

Target file `src/data/mufradat/{NN}.json`. `NN` is the hijaiyah position of the root's first letter (hamza counts as alif): `01` ا/ء, `02` ب, `03` ت, `04` ث, `05` ج, `06` ح, `07` خ, `08` د, `09` ذ, `10` ر, `11` ز, `12` س, `13` ش, `14` ص, `15` ض, `16` ط, `17` ظ, `18` ع, `19` غ, `20` ف, `21` ق, `22` ك, `23` ل, `24` م, `25` ن, `26` ه, `27` و, `28` ي. 2-space indentation:

```json
{
  "entries": [
    {
      "root": "ض ر ب",
      "asl": "<one Indonesian sentence: the core meaning every derivative shares>",
      "explanation": "<3–6 Indonesian sentences: what Ibn Faris and Ar-Raghib say the asl is, and how the main meanings branch from it>",
      "quotes": [
        { "book": "maqayis", "arabic": "<verbatim>", "translation": "<Indonesian>" },
        { "book": "mufradat", "arabic": "<verbatim>", "translation": "<Indonesian>" }
      ],
      "derivatives": [
        {
          "arabic": "ضَرَبَ",
          "transliteration": "dhoroba",
          "type": "fi'l",
          "pattern": "فَعَلَ",
          "meaning": "memukul",
          "branch": "<one Indonesian sentence: how this word grows out of the asl>",
          "example": {
            "surah": 2,
            "ayah": 60,
            "arabic": "<verbatim slice of the Uthmani ayah>",
            "translation": "<Indonesian, for just the slice>"
          }
        }
      ]
    }
  ]
}
```

Rules:
- `root` uses the hamza form that reads naturally (`أ ص ل`, `ش ي ء`). Lookups fold every hamza form together, so `ء ر ض` in a breakdown file still finds `أ ر ض`.
- `type` is `ism`, `fi'l` or `harf`. `pattern` (the wazn, with harakat) is optional: leave it out for plurals and set phrases.
- `quotes` and `example` are optional, but every entry should have both quotes unless a book has no entry for the root.
- Create the file with `{ "entries": [] }` if it does not exist, then add entries. The manifest script sorts them.

## Steps

1. Read both sources for each root with `scripts/mufradat-source.js`.
2. Fetch each example ayah, write the entries into their letter files.
3. Verify the examples and rebuild the manifest:
   ```
   npm run check-mufradat -- --fix
   npm run generate-mufradat-manifest
   ```
   `--fix` replaces a slice whose marks are only stacked in a different order (fatha before shadda) with the exact ayah text. Any example it still reports is not in its ayah: fix it by hand.
4. Report the roots added, the letter files touched and the total number of roots. Remind the user that the asl, explanations and translations are your analysis, and worth a quick check against the two books.
