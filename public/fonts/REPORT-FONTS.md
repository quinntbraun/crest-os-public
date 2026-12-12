# Report font provenance

Crest Report Sans is a print-format derivative of the existing IBM Plex Sans files in this directory. The application interface continues to use the unchanged original WOFF2 files. Original copyright, license and attribution remain in the fonts and [OFL.txt](OFL.txt).

The derivative has a different family and PostScript name to respect the original reserved font name. It changes packaging and naming, not the glyph design. Its purpose is reliable PDF embedding: the pinned renderer/font engine fails when subsetting a composite accented glyph from the original WOFF2 file. The TrueType derivative passes the independent decoded/rendered PDF regression.

Reproduce with `scripts/prepare-report-fonts.py` using the private build tool `fonttools[woff]==4.69.1`. [report-font-provenance.json](report-font-provenance.json) records original and generated SHA-256 identities. This is not a production Python dependency. The OFL's [format conversion and naming guidance](https://openfontlicense.org/webfonts-and-reserved-font-names/) informs this packaging decision.

PDFs embed only the glyphs used. The generator checks source-text glyph coverage before writing; unsupported characters cause an explicit failure and leave the CSV available instead of silently changing names or other source text. A broader font fallback remains necessary if Crest needs reports containing scripts outside this font's coverage.
